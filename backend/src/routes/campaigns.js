const router = require('express').Router();
const { Op } = require('sequelize');
const {
  Campaign, Recipient, Template, Lead, Unsubscribe, Setting, LeadEvent,
} = require('../models');
const { verifyToken } = require('../services/auth');
const { buildWhere } = require('./leads');
const { processQueue, sentToday } = require('../services/queue');
const { createTransport, fromAddress } = require('../services/mailer');
const { varsFor, render, emailHtml, emailText } = require('../services/template');
const { handler, httpError } = require('../services/util');

router.use(verifyToken);

// Leads que receberiam a campanha: com e-mail, fora da lista de descadastro.
const audience = async (accountId, filters = {}) => {
  const where = { ...buildWhere(accountId, filters), email: { [Op.ne]: null }, emailStatus: { [Op.or]: [{ [Op.is]: null }, { [Op.ne]: 'sem_mx' }] } };
  const leads = await Lead.findAll({ where, attributes: ['id', 'email', 'name'], limit: 5000 });
  const unsubs = new Set((await Unsubscribe.findAll({ where: { accountId }, attributes: ['email'] })).map((u) => u.email));
  let list = leads.filter((l) => !unsubs.has(l.email.toLowerCase()));
  if (filters.skipContacted) {
    const contacted = new Set((await Recipient.findAll({ where: { accountId, status: 'enviado' }, attributes: ['leadId'] })).map((r) => r.leadId));
    list = list.filter((l) => !contacted.has(l.id));
  }
  return list;
};

const statsFor = async (campaignIds) => {
  if (!campaignIds.length) return {};
  const rows = await Recipient.findAll({
    where: { campaignId: { [Op.in]: campaignIds } },
    attributes: ['campaignId', 'status', [Recipient.sequelize.fn('COUNT', '*'), 'total']],
    group: ['campaignId', 'status'], raw: true,
  });
  const out = {};
  for (const r of rows) {
    out[r.campaignId] = out[r.campaignId] || { pendente: 0, enviado: 0, falhou: 0, ignorado: 0 };
    out[r.campaignId][r.status] = Number(r.total);
  }
  return out;
};

router.get('/', handler(async (req, res) => {
  const campaigns = await Campaign.findAll({
    where: { accountId: req.account.id }, order: [['createdAt', 'DESC']],
    include: [{ model: Template, as: 'template', attributes: ['id', 'name'] }],
  });
  const stats = await statsFor(campaigns.map((c) => c.id));
  res.json({
    campaigns: campaigns.map((c) => ({ ...c.toJSON(), stats: stats[c.id] || { pendente: 0, enviado: 0, falhou: 0, ignorado: 0 } })),
    sentToday: await sentToday(req.account.id),
    dailyLimit: req.plan.emailDaily,
  });
}));

router.post('/preview', handler(async (req, res) => {
  const list = await audience(req.account.id, req.body.filters || {});
  res.json({ count: list.length, sample: list.slice(0, 5).map((l) => ({ id: l.id, name: l.name, email: l.email })) });
}));

// Prévia do e-mail renderizado para um lead de exemplo.
router.post('/render', handler(async (req, res) => {
  const template = await Template.findOne({ where: { id: req.body.templateId, accountId: req.account.id } });
  if (!template) throw httpError(404, 'Modelo não encontrado.');
  const lead = req.body.leadId ? await Lead.findOne({ where: { id: req.body.leadId, accountId: req.account.id } }) : null;
  const settings = await Setting.findOne({ where: { accountId: req.account.id } });
  const vars = varsFor(lead || { name: 'Barbearia Exemplo', city: 'Sua cidade', category: 'Barbearia' }, { userName: req.user.name, senderName: settings?.senderName, offer: settings?.offerDescription });
  const body = render(template.body, vars);
  res.json({ subject: render(template.subject, vars), html: emailHtml({ body, signature: settings?.signature, companyInfo: settings?.companyInfo, unsubscribeUrl: '#' }) });
}));

router.post('/', handler(async (req, res) => {
  const { name, templateId, followupTemplateId, followupDays, intervalSeconds, dailyLimit, businessHoursOnly, filters = {}, start } = req.body;
  if (!String(name || '').trim()) throw httpError(400, 'Dê um nome para a campanha.');
  const template = await Template.findOne({ where: { id: templateId, accountId: req.account.id, channel: 'email' } });
  if (!template) throw httpError(400, 'Escolha um modelo de e-mail.');
  if (followupTemplateId && !(await Template.findOne({ where: { id: followupTemplateId, accountId: req.account.id, channel: 'email' } }))) throw httpError(400, 'Modelo de follow-up inválido.');
  const list = await audience(req.account.id, filters);
  if (!list.length) throw httpError(400, 'Nenhum lead com e-mail corresponde a esses filtros.');

  const campaign = await Campaign.create({
    accountId: req.account.id, userId: req.user.id, name: String(name).trim().slice(0, 120), templateId,
    followupTemplateId: followupTemplateId || null, followupDays: followupTemplateId ? Math.max(1, Number(followupDays) || 3) : null,
    intervalSeconds: Math.max(30, Number(intervalSeconds) || 120),
    dailyLimit: Math.min(Math.max(1, Number(dailyLimit) || req.plan.emailDaily), req.plan.emailDaily),
    businessHoursOnly: businessHoursOnly !== false, filters, status: start ? 'ativa' : 'rascunho',
  });
  await Recipient.bulkCreate(list.map((l) => ({ accountId: req.account.id, campaignId: campaign.id, leadId: l.id, email: l.email.toLowerCase() })));
  res.status(201).json(campaign);
}));

const findCampaign = async (req) => {
  const c = await Campaign.findOne({ where: { id: req.params.id, accountId: req.account.id } });
  if (!c) throw httpError(404, 'Campanha não encontrada.');
  return c;
};

router.get('/:id', handler(async (req, res) => {
  const c = await Campaign.findOne({
    where: { id: req.params.id, accountId: req.account.id },
    include: [{ model: Template, as: 'template' }, { model: Template, as: 'followupTemplate' }],
  });
  if (!c) throw httpError(404, 'Campanha não encontrada.');
  const recipients = await Recipient.findAll({
    where: { campaignId: c.id }, include: [{ model: Lead, attributes: ['id', 'name', 'status', 'city'] }],
    order: [['step', 'ASC'], ['id', 'ASC']], limit: 2000,
  });
  const stats = (await statsFor([c.id]))[c.id] || { pendente: 0, enviado: 0, falhou: 0, ignorado: 0 };
  res.json({ ...c.toJSON(), stats, recipients });
}));

router.patch('/:id', handler(async (req, res) => {
  const c = await findCampaign(req);
  const updates = {};
  if (req.body.status) {
    if (!['ativa', 'pausada'].includes(req.body.status)) throw httpError(400, 'Status inválido.');
    if (c.status === 'concluida') throw httpError(400, 'Esta campanha já terminou.');
    updates.status = req.body.status;
    if (req.body.status === 'ativa') updates.lastError = null;
  }
  if (req.body.name) updates.name = String(req.body.name).slice(0, 120);
  if (req.body.intervalSeconds) updates.intervalSeconds = Math.max(30, Number(req.body.intervalSeconds));
  if (req.body.dailyLimit) updates.dailyLimit = Math.min(Math.max(1, Number(req.body.dailyLimit)), req.plan.emailDaily);
  if (req.body.businessHoursOnly !== undefined) updates.businessHoursOnly = !!req.body.businessHoursOnly;
  await c.update(updates);
  res.json(c);
}));

// Reenvia os que falharam.
router.post('/:id/retry', handler(async (req, res) => {
  const c = await findCampaign(req);
  const [count] = await Recipient.update({ status: 'pendente', error: null }, { where: { campaignId: c.id, status: 'falhou' } });
  if (count && c.status === 'concluida') await c.update({ status: 'pausada' });
  res.json({ count });
}));

// "Enviar agora": processa as campanhas ativas da conta sem esperar o agendador.
router.post('/process', handler(async (req, res) => res.json(await processQueue({ accountId: req.account.id, force: true }))));

router.delete('/:id', handler(async (req, res) => {
  const c = await findCampaign(req);
  await Recipient.destroy({ where: { campaignId: c.id } });
  await c.destroy();
  res.status(204).end();
}));

// Envia um e-mail avulso para um lead.
router.post('/send-one', handler(async (req, res) => {
  const lead = await Lead.findOne({ where: { id: req.body.leadId, accountId: req.account.id } });
  const template = await Template.findOne({ where: { id: req.body.templateId, accountId: req.account.id, channel: 'email' } });
  if (!lead?.email) throw httpError(400, 'Este lead não tem e-mail.');
  if (!template) throw httpError(400, 'Escolha um modelo de e-mail.');
  if (await Unsubscribe.findOne({ where: { accountId: req.account.id, email: lead.email.toLowerCase() } })) throw httpError(400, 'Este contato pediu para não receber e-mails.');
  if (await sentToday(req.account.id) >= req.plan.emailDaily) throw httpError(402, 'Limite diário de e-mails do plano atingido.');
  // Campanha "Avulsos" guarda o histórico e o link de descadastro.
  const [campaign] = await Campaign.findOrCreate({
    where: { accountId: req.account.id, name: 'E-mails avulsos' },
    defaults: { accountId: req.account.id, userId: req.user.id, name: 'E-mails avulsos', templateId: template.id, status: 'concluida' },
  });
  const settings = await Setting.findOne({ where: { accountId: req.account.id } });
  const transporter = createTransport(settings);
  const recipient = await Recipient.create({ accountId: req.account.id, campaignId: campaign.id, leadId: lead.id, email: lead.email.toLowerCase(), status: 'pendente' });
  const appUrl = (process.env.APP_URL || '').replace(/\/+$/, '');
  const vars = varsFor(lead, { userName: req.user.name, senderName: settings.senderName, offer: settings.offerDescription });
  const body = render(req.body.body || template.body, vars);
  const unsubscribeUrl = `${appUrl}/descadastrar/${recipient.token}`;
  try {
    await transporter.sendMail({
      from: fromAddress(settings), to: lead.email, replyTo: settings.replyTo || undefined, subject: render(req.body.subject || template.subject, vars),
      text: emailText({ body, signature: settings.signature, companyInfo: settings.companyInfo, unsubscribeUrl }),
      html: emailHtml({ body, signature: settings.signature, companyInfo: settings.companyInfo, unsubscribeUrl }),
      headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` },
    });
  } catch (error) {
    await recipient.update({ status: 'falhou', error: String(error.message).slice(0, 500) });
    throw httpError(502, `Não foi possível enviar: ${error.message}`);
  }
  await recipient.update({ status: 'enviado', sentAt: new Date() });
  await LeadEvent.create({ accountId: req.account.id, leadId: lead.id, userId: req.user.id, type: 'email', description: `E-mail "${template.name}" enviado` });
  await lead.update({ lastContactAt: new Date(), ...(lead.status === 'novo' ? { status: 'contatado' } : {}) });
  res.json({ ok: true });
}));

module.exports = router;
