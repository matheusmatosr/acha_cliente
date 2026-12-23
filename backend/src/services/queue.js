const { Op } = require('sequelize');
const {
  Account, Campaign, Recipient, Lead, LeadEvent, Setting, Template, Unsubscribe, User,
} = require('../models');
const { createTransport, fromAddress, hasSmtp } = require('./mailer');
const { varsFor, render, emailHtml, emailText } = require('./template');
const { checkEmail } = require('./mailcheck');
const { refreshAccount, getPlan } = require('./plan');
const { DAY, isBusinessHours, startOfDaySP } = require('./util');

const appUrl = () => (process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, '');

exports.sentToday = (accountId) => Recipient.count({ where: { accountId, status: 'enviado', sentAt: { [Op.gte]: startOfDaySP() } } });

// Envia os próximos e-mails de uma campanha, respeitando intervalo, limite diário e horário.
const processCampaign = async (campaign, { force = false } = {}) => {
  const now = new Date();
  if (campaign.businessHoursOnly && !isBusinessHours(now)) return { campaignId: campaign.id, skipped: 'fora do horário comercial' };
  const intervalMs = Math.max(campaign.intervalSeconds || 60, 20) * 1000;
  const elapsed = campaign.lastSentAt ? now - new Date(campaign.lastSentAt) : Infinity;
  if (!force && elapsed < intervalMs) return { campaignId: campaign.id, skipped: 'aguardando intervalo' };

  const account = await refreshAccount(await Account.findByPk(campaign.accountId));
  // Conta bloqueada ou pendente não envia.
  if (account.status !== 'ativo') return { campaignId: campaign.id, skipped: 'conta sem acesso' };
  const plan = getPlan(account);
  const settings = await Setting.findOne({ where: { accountId: account.id } });
  if (!hasSmtp(settings)) {
    await campaign.update({ status: 'pausada', lastError: 'Configure o envio de e-mail (SMTP) em Configurações e reative a campanha.' });
    return { campaignId: campaign.id, skipped: 'sem SMTP' };
  }

  const limit = Math.min(campaign.dailyLimit || plan.emailDaily, plan.emailDaily);
  const already = await exports.sentToday(account.id);
  if (already >= limit) return { campaignId: campaign.id, skipped: 'limite diário atingido' };

  // Em cada execução (a cada minuto), envia o que o intervalo permite, até 5.
  const slots = force ? 1 : Math.min(5, Number.isFinite(elapsed) ? Math.max(1, Math.floor(elapsed / intervalMs)) : 1, limit - already);
  const transporter = createTransport(settings);
  const owner = campaign.userId ? await User.findByPk(campaign.userId) : null;
  let sent = 0;
  let failed = 0;

  for (let i = 0; i < slots; i += 1) {
    const r = await Recipient.findOne({
      where: { campaignId: campaign.id, status: 'pendente', scheduledFor: { [Op.lte]: new Date() } },
      include: [Lead], order: [['step', 'ASC'], ['id', 'ASC']],
    });
    if (!r) {
      const future = await Recipient.count({ where: { campaignId: campaign.id, status: 'pendente' } });
      if (!future) await campaign.update({ status: 'concluida' });
      break;
    }
    const lead = r.Lead;
    const unsub = await Unsubscribe.findOne({ where: { accountId: account.id, email: r.email.toLowerCase() } });
    if (!lead || unsub) { await r.update({ status: 'ignorado', error: unsub ? 'Pediu para sair da lista' : 'Lead removido' }); i -= 1; continue; }
    if (r.step === 2 && lead.status !== 'contatado') { await r.update({ status: 'ignorado', error: 'Lead já avançou no funil' }); i -= 1; continue; }
    // Domínio sem servidor de e-mail: não envia (evitaria devolução).
    if ((lead.emailStatus || await checkEmail(r.email)) === 'sem_mx') {
      if (!lead.emailStatus) await lead.update({ emailStatus: 'sem_mx' });
      await r.update({ status: 'ignorado', error: 'O domínio do e-mail não recebe mensagens' }); i -= 1; continue;
    }

    const template = await Template.findByPk(r.step === 2 ? campaign.followupTemplateId : campaign.templateId);
    if (!template) { await r.update({ status: 'falhou', error: 'Modelo de e-mail removido' }); continue; }
    const vars = varsFor(lead, { offer: settings.offerDescription, userName: owner?.name, senderName: settings.senderName });
    const unsubscribeUrl = `${appUrl()}/descadastrar/${r.token}`;
    const body = render(template.body, vars);
    try {
      await transporter.sendMail({
        from: fromAddress(settings),
        to: r.email,
        replyTo: settings.replyTo || undefined,
        subject: render(template.subject || 'Olá, {nome}', vars),
        text: emailText({ body, signature: settings.signature, companyInfo: settings.companyInfo, unsubscribeUrl }),
        html: emailHtml({ body, signature: settings.signature, companyInfo: settings.companyInfo, unsubscribeUrl }),
        headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
      });
      await r.update({ status: 'enviado', sentAt: new Date(), error: null });
      const leadUpdate = { lastContactAt: new Date() };
      if (lead.status === 'novo') leadUpdate.status = 'contatado';
      await lead.update(leadUpdate);
      await LeadEvent.create({ accountId: account.id, leadId: lead.id, userId: campaign.userId, type: 'email', description: `E-mail "${template.name}" enviado (${campaign.name})`, meta: { campaignId: campaign.id, step: r.step } });
      if (r.step === 1 && campaign.followupTemplateId && campaign.followupDays) {
        await Recipient.create({ accountId: account.id, campaignId: campaign.id, leadId: lead.id, email: r.email, step: 2, scheduledFor: new Date(Date.now() + campaign.followupDays * DAY) });
      }
      sent += 1;
    } catch (error) {
      await r.update({ status: 'falhou', error: String(error.message || error).slice(0, 500) });
      failed += 1;
      // Falha de autenticação SMTP: pausa para não queimar a fila inteira.
      if (/auth|login|credentials|535|534/i.test(error.message || '')) {
        await campaign.update({ status: 'pausada', lastError: `O servidor de e-mail recusou o login: ${error.message}` });
        break;
      }
    }
  }
  await campaign.update({ lastSentAt: new Date(), ...(sent ? { lastError: null } : {}) });
  return { campaignId: campaign.id, sent, failed };
};

exports.processQueue = async ({ accountId, force } = {}) => {
  const where = { status: 'ativa' };
  if (accountId) where.accountId = accountId;
  const campaigns = await Campaign.findAll({ where, order: [['lastSentAt', 'ASC NULLS FIRST']] });
  const results = [];
  const started = Date.now();
  for (const c of campaigns) {
    if (Date.now() - started > 45000) break; // folga para o limite de tempo da função
    try { results.push(await processCampaign(c, { force })); } catch (error) {
      results.push({ campaignId: c.id, error: error.message });
    }
  }
  return results;
};
