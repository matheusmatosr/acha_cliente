const router = require('express').Router();
const { Op } = require('sequelize');
const {
  Lead, LeadEvent, Recipient, User,
} = require('../models');
const { verifyToken } = require('../services/auth');
const { findContacts } = require('../services/enrich');
const { checkEmail } = require('../services/mailcheck');
const { handler, httpError, startOfDaySP, isEmail } = require('../services/util');

router.use(verifyToken);

const STATUSES = ['novo', 'contatado', 'respondeu', 'negociando', 'fechado', 'perdido'];
const STATUS_LABEL = { novo: 'Novo', contatado: 'Contatado', respondeu: 'Respondeu', negociando: 'Negociando', fechado: 'Fechado', perdido: 'Perdido' };

// Filtros compartilhados pela lista, exportação e campanhas.
const buildWhere = (accountId, q = {}) => {
  const where = { accountId };
  if (q.status) where.status = { [Op.in]: String(q.status).split(',').filter((s) => STATUSES.includes(s)) };
  if (q.niche) where.niche = q.niche;
  if (q.searchId) where.searchId = Number(q.searchId);
  if (q.q) where[Op.or] = [{ name: { [Op.iLike]: `%${q.q}%` } }, { city: { [Op.iLike]: `%${q.q}%` } }, { address: { [Op.iLike]: `%${q.q}%` } }];
  if (q.hasEmail === '1' || q.hasEmail === true) where.email = { [Op.ne]: null };
  if (q.hasPhone === '1' || q.hasPhone === true) where.phone = { [Op.ne]: null };
  if (q.noWebsite === '1' || q.noWebsite === true) where.hasWebsite = false;
  if (q.isNew === '1') where.isNew = true;
  if (q.ids) where.id = { [Op.in]: String(q.ids).split(',').map(Number).filter(Boolean) };
  return where;
};

const ORDER = {
  score: [['score', 'DESC'], ['distanceKm', 'ASC']],
  distance: [['distanceKm', 'ASC']],
  recent: [['createdAt', 'DESC']],
  name: [['name', 'ASC']],
  rating: [['rating', 'DESC NULLS LAST']],
};

router.get('/', handler(async (req, res) => {
  const pageSize = Math.min(Number(req.query.pageSize) || 50, 500);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const { rows, count } = await Lead.findAndCountAll({
    where: buildWhere(req.account.id, req.query),
    order: ORDER[req.query.sort] || ORDER.recent,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  });
  res.json({ rows, total: count, page, pageSize });
}));

router.get('/export', handler(async (req, res) => {
  const rows = await Lead.findAll({ where: buildWhere(req.account.id, req.query), order: ORDER.recent, limit: 10000 });
  const cols = [['name', 'Nome'], ['category', 'Categoria'], ['status', 'Status'], ['phone', 'Telefone'], ['whatsapp', 'WhatsApp'], ['email', 'E-mail'],
    ['website', 'Site'], ['instagram', 'Instagram'], ['address', 'Endereço'], ['district', 'Bairro'], ['city', 'Cidade'], ['rating', 'Nota'],
    ['reviews', 'Avaliações'], ['distanceKm', 'Distância (km)'], ['reason', 'Motivo'], ['notes', 'Anotações'], ['mapsUrl', 'Mapa']];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cols.map((c) => esc(c[1])).join(';'), ...rows.map((r) => cols.map(([k]) => esc(k === 'status' ? STATUS_LABEL[r[k]] : r[k])).join(';'))].join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="leads-acha-cliente.csv"');
  res.send(`﻿${csv}`);
}));

router.get('/stats', handler(async (req, res) => {
  const rows = await Lead.findAll({ where: { accountId: req.account.id }, attributes: ['status', [Lead.sequelize.fn('COUNT', '*'), 'total']], group: ['status'], raw: true });
  res.json(Object.fromEntries(STATUSES.map((s) => [s, Number(rows.find((r) => r.status === s)?.total || 0)])));
}));

// Fila do WhatsApp: leads novos com telefone, um por vez.
router.get('/whatsapp-queue', handler(async (req, res) => {
  const where = { ...buildWhere(req.account.id, req.query), status: 'novo', whatsapp: { [Op.ne]: null } };
  const rows = await Lead.findAll({ where, order: ORDER.score, limit: 100 });
  const today = await LeadEvent.count({ where: { accountId: req.account.id, userId: req.user.id, type: 'whatsapp', createdAt: { [Op.gte]: startOfDaySP() } } });
  res.json({ rows, today, limit: req.plan.whatsappDaily });
}));

router.get('/:id', handler(async (req, res) => {
  const lead = await Lead.findOne({
    where: { id: req.params.id, accountId: req.account.id },
    include: [
      { model: LeadEvent, as: 'events', include: [{ model: User, attributes: ['id', 'name'] }] },
    ],
    order: [[{ model: LeadEvent, as: 'events' }, 'createdAt', 'DESC']],
  });
  if (!lead) throw httpError(404, 'Lead não encontrado.');
  res.json(lead);
}));

const findLead = async (req) => {
  const lead = await Lead.findOne({ where: { id: req.params.id, accountId: req.account.id } });
  if (!lead) throw httpError(404, 'Lead não encontrado.');
  return lead;
};

const changeStatus = async (req, lead, status) => {
  if (!STATUSES.includes(status) || status === lead.status) return;
  const from = lead.status;
  await lead.update({ status, closedAt: status === 'fechado' ? new Date() : lead.closedAt, isNew: false });
  await LeadEvent.create({ accountId: req.account.id, leadId: lead.id, userId: req.user.id, type: 'status', description: `${STATUS_LABEL[from]} → ${STATUS_LABEL[status]}`, meta: { from, to: status } });
};

router.patch('/:id', handler(async (req, res) => {
  const lead = await findLead(req);
  const updates = {};
  for (const k of ['name', 'phone', 'website', 'instagram', 'notes', 'address', 'city', 'district']) {
    if (req.body[k] !== undefined) updates[k] = req.body[k] === '' ? null : String(req.body[k]).slice(0, 2000);
  }
  if (req.body.email !== undefined) {
    if (req.body.email && !isEmail(req.body.email)) throw httpError(400, 'E-mail inválido.');
    updates.email = req.body.email ? String(req.body.email).trim().toLowerCase() : null;
    updates.emailSource = req.body.email ? 'manual' : null;
    updates.emailStatus = req.body.email ? await checkEmail(updates.email) : null;
  }
  if (req.body.value !== undefined) updates.value = req.body.value === '' || req.body.value === null ? null : Number(req.body.value);
  if (req.body.assignedUserId !== undefined) updates.assignedUserId = req.body.assignedUserId || null;
  await lead.update(updates);
  if (req.body.status) await changeStatus(req, lead, req.body.status);
  res.json(lead);
}));

router.post('/bulk', handler(async (req, res) => {
  const ids = (req.body.ids || []).map(Number).filter(Boolean);
  if (!ids.length) throw httpError(400, 'Selecione ao menos um lead.');
  const leads = await Lead.findAll({ where: { accountId: req.account.id, id: { [Op.in]: ids } } });
  if (req.body.action === 'delete') {
    await LeadEvent.destroy({ where: { accountId: req.account.id, leadId: { [Op.in]: ids } } });
    await Recipient.destroy({ where: { accountId: req.account.id, leadId: { [Op.in]: ids }, status: 'pendente' } });
    await Lead.destroy({ where: { accountId: req.account.id, id: { [Op.in]: ids } } });
  } else if (req.body.action === 'status') {
    for (const lead of leads) await changeStatus(req, lead, req.body.status);
  } else throw httpError(400, 'Ação inválida.');
  res.json({ ok: true, count: leads.length });
}));

router.delete('/:id', handler(async (req, res) => {
  const lead = await findLead(req);
  await LeadEvent.destroy({ where: { leadId: lead.id } });
  await Recipient.destroy({ where: { leadId: lead.id, status: 'pendente' } });
  await lead.destroy();
  res.status(204).end();
}));

// Registro manual: anotação, ligação ou mensagem enviada.
router.post('/:id/events', handler(async (req, res) => {
  const lead = await findLead(req);
  const type = ['note', 'call', 'whatsapp', 'email'].includes(req.body.type) ? req.body.type : 'note';
  const description = String(req.body.description || '').trim().slice(0, 2000);
  if (!description) throw httpError(400, 'Escreva a anotação.');
  const event = await LeadEvent.create({ accountId: req.account.id, leadId: lead.id, userId: req.user.id, type, description });
  res.status(201).json(event);
}));

// Abriu o WhatsApp pelo sistema: registra o contato e respeita o limite do plano.
router.post('/:id/whatsapp', handler(async (req, res) => {
  const lead = await findLead(req);
  const today = await LeadEvent.count({ where: { accountId: req.account.id, userId: req.user.id, type: 'whatsapp', createdAt: { [Op.gte]: startOfDaySP() } } });
  if (req.plan.whatsappDaily && today >= req.plan.whatsappDaily) {
    throw httpError(402, `Você chegou ao limite de ${req.plan.whatsappDaily} conversas por dia do plano ${req.plan.name}.`);
  }
  await LeadEvent.create({ accountId: req.account.id, leadId: lead.id, userId: req.user.id, type: 'whatsapp', description: 'Mensagem aberta no WhatsApp' });
  await lead.update({ lastContactAt: new Date() });
  if (lead.status === 'novo') await changeStatus(req, lead, 'contatado');
  res.json({ ok: true, today: today + 1, lead });
}));

// Procura e-mail no site de cada lead (até 6 por chamada; o painel chama em lotes).
router.post('/enrich', handler(async (req, res) => {
  const ids = (req.body.ids || []).map(Number).filter(Boolean).slice(0, 6);
  const leads = await Lead.findAll({ where: { accountId: req.account.id, id: { [Op.in]: ids } } });
  const results = await Promise.all(leads.map(async (lead) => {
    if (lead.email) {
      if (!lead.emailStatus) await lead.update({ emailStatus: await checkEmail(lead.email) });
      return { id: lead.id, email: lead.email, emailStatus: lead.emailStatus, found: false };
    }
    if (!lead.website) return { id: lead.id, email: null, found: false };
    const { email, instagram } = await findContacts(lead.website);
    const emailStatus = email ? await checkEmail(email) : null;
    await lead.update({ email: email || null, emailSource: email ? 'site' : null, emailStatus, instagram: lead.instagram || instagram, emailCheckedAt: new Date() });
    return { id: lead.id, email, emailStatus, found: !!email };
  }));
  res.json(results);
}));

module.exports = router;
module.exports.buildWhere = buildWhere;
module.exports.STATUSES = STATUSES;
