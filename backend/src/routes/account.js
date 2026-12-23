const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const {
  sequelize, User, Lead, LeadEvent, Search, Template, Campaign, Recipient, Setting, Unsubscribe, Account,
} = require('../models');
const { verifyToken, requireOwner, publicUser } = require('../services/auth');
const { searchesUsed } = require('../services/plan');
const { handler, httpError, isEmail, DAY, startOfDaySP } = require('../services/util');

router.use(verifyToken);

router.get('/team', handler(async (req, res) => {
  const users = await User.findAll({ where: { accountId: req.account.id }, order: [['createdAt', 'ASC']] });
  res.json({ users: users.map(publicUser), limit: req.plan.team });
}));

router.post('/team', requireOwner, handler(async (req, res) => {
  const count = await User.count({ where: { accountId: req.account.id } });
  if (count >= req.plan.team) throw httpError(402, `O plano ${req.plan.name} permite ${req.plan.team} pessoa(s). Mude de plano para adicionar mais.`);
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!name || !isEmail(email) || password.length < 6) throw httpError(400, 'Informe nome, e-mail válido e senha com 6+ caracteres.');
  if (await User.findOne({ where: { email } })) throw httpError(409, 'Este e-mail já tem conta.');
  const user = await User.create({ accountId: req.account.id, name, email, password: await bcrypt.hash(password, 10), role: 'member' });
  res.status(201).json(publicUser(user));
}));

router.delete('/team/:id', requireOwner, handler(async (req, res) => {
  const user = await User.findOne({ where: { id: req.params.id, accountId: req.account.id } });
  if (!user) throw httpError(404, 'Pessoa não encontrada.');
  if (user.role === 'owner') throw httpError(400, 'O dono da conta não pode ser removido.');
  await user.destroy();
  res.status(204).end();
}));

// Painel da equipe: contatos, respostas e fechamentos por pessoa.
router.get('/team/stats', handler(async (req, res) => {
  if (!req.plan.teamPanel) throw httpError(402, 'O painel da equipe está no plano Equipe.');
  const days = Math.min(Number(req.query.days) || 30, 365);
  const since = new Date(Date.now() - days * DAY);
  const users = await User.findAll({ where: { accountId: req.account.id } });
  const events = await LeadEvent.findAll({ where: { accountId: req.account.id, createdAt: { [Op.gte]: since } }, attributes: ['userId', 'type', 'meta'], raw: true });
  const stats = users.map((u) => {
    const mine = events.filter((e) => e.userId === u.id);
    return {
      user: publicUser(u),
      contatos: mine.filter((e) => ['whatsapp', 'email', 'call'].includes(e.type)).length,
      respostas: mine.filter((e) => e.type === 'status' && e.meta?.to === 'respondeu').length,
      fechados: mine.filter((e) => e.type === 'status' && e.meta?.to === 'fechado').length,
    };
  });
  res.json({ days, stats });
}));

router.get('/dashboard', handler(async (req, res) => {
  const accountId = req.account.id;
  const rows = await Lead.findAll({ where: { accountId }, attributes: ['status', [sequelize.fn('COUNT', '*'), 'total']], group: ['status'], raw: true });
  const byStatus = Object.fromEntries(rows.map((r) => [r.status, Number(r.total)]));
  const weekAgo = new Date(Date.now() - 7 * DAY);
  const [totalLeads, withEmail, newThisWeek, emailsToday, emailsTotal, activeCampaigns, scheduledNews, recent, autoSearches, closedValue] = await Promise.all([
    Lead.count({ where: { accountId } }),
    Lead.count({ where: { accountId, email: { [Op.ne]: null } } }),
    Lead.count({ where: { accountId, createdAt: { [Op.gte]: weekAgo } } }),
    Recipient.count({ where: { accountId, status: 'enviado', sentAt: { [Op.gte]: startOfDaySP() } } }),
    Recipient.count({ where: { accountId, status: 'enviado' } }),
    Campaign.count({ where: { accountId, status: 'ativa' } }),
    Lead.findAll({ where: { accountId, isNew: true }, order: [['createdAt', 'DESC']], limit: 8 }),
    LeadEvent.findAll({ where: { accountId }, order: [['createdAt', 'DESC']], limit: 10, include: [{ model: User, attributes: ['name'] }] }),
    Search.count({ where: { accountId, auto: { [Op.ne]: 'none' } } }),
    Lead.sum('value', { where: { accountId, status: 'fechado' } }),
  ]);
  const leadNames = Object.fromEntries((await Lead.findAll({ where: { id: recent.map((e) => e.leadId) }, attributes: ['id', 'name'] })).map((l) => [l.id, l.name]));
  res.json({
    byStatus, totalLeads, withEmail, newThisWeek, emailsToday, emailsTotal, activeCampaigns, autoSearches, closedValue: Number(closedValue || 0),
    searches: { used: searchesUsed(req.account), limit: req.plan.searchesPerMonth }, emailDaily: req.plan.emailDaily,
    scheduledNews, recent: recent.map((e) => ({ ...e.toJSON(), leadName: leadNames[e.leadId] })),
  });
}));

// LGPD: exportar todos os dados da conta.
router.get('/export', requireOwner, handler(async (req, res) => {
  const where = { accountId: req.account.id };
  const settings = await Setting.findOne({ where });
  const data = {
    exportadoEm: new Date(), conta: req.account.toJSON(),
    usuarios: (await User.findAll({ where })).map(publicUser),
    configuracoes: settings ? { ...settings.toJSON(), smtpPass: undefined } : null,
    leads: await Lead.findAll({ where }), eventos: await LeadEvent.findAll({ where }), buscas: await Search.findAll({ where }),
    modelos: await Template.findAll({ where }), campanhas: await Campaign.findAll({ where }), envios: await Recipient.findAll({ where }),
    descadastros: await Unsubscribe.findAll({ where }),
  };
  res.setHeader('Content-Disposition', 'attachment; filename="meus-dados-acha-cliente.json"');
  res.json(data);
}));

// LGPD: excluir a conta e todos os dados.
router.delete('/', requireOwner, handler(async (req, res) => {
  if (req.user.isAdmin) throw httpError(400, 'A conta do administrador não pode ser excluída por aqui.');
  const where = { accountId: req.account.id };
  await sequelize.transaction(async (transaction) => {
    for (const M of [Recipient, Campaign, LeadEvent, Lead, Search, Template, Unsubscribe, Setting, User]) await M.destroy({ where, transaction });
    await Account.destroy({ where: { id: req.account.id }, transaction });
  });
  res.status(204).end();
}));

module.exports = router;
