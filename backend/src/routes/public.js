const router = require('express').Router();
const { Op } = require('sequelize');
const { Recipient, Unsubscribe, OptOut, Lead } = require('../models');
const { handler, httpError, onlyDigits, domainOf, isEmail } = require('../services/util');

router.get('/unsubscribe/:token', handler(async (req, res) => {
  const r = await Recipient.findOne({ where: { token: req.params.token } });
  if (!r) throw httpError(404, 'Link inválido.');
  const done = await Unsubscribe.findOne({ where: { accountId: r.accountId, email: r.email } });
  res.json({ email: r.email.replace(/^(.).*(@.*)$/, '$1***$2'), done: !!done });
}));

router.post('/unsubscribe/:token', handler(async (req, res) => {
  const r = await Recipient.findOne({ where: { token: req.params.token } });
  if (!r) throw httpError(404, 'Link inválido.');
  await Unsubscribe.findOrCreate({ where: { accountId: r.accountId, email: r.email }, defaults: { accountId: r.accountId, email: r.email } });
  await Recipient.update({ status: 'ignorado', error: 'Pediu para sair da lista' }, { where: { accountId: r.accountId, email: r.email, status: 'pendente' } });
  res.json({ ok: true });
}));

// "Remover meu negócio": apaga da base e bloqueia buscas futuras.
router.post('/optout', handler(async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 200);
  const phone = onlyDigits(req.body.phone).slice(0, 20);
  const email = String(req.body.email || '').trim().toLowerCase();
  const website = req.body.website ? domainOf(req.body.website) : null;
  if (!name || (!phone && !email && !website)) throw httpError(400, 'Informe o nome do negócio e pelo menos telefone, e-mail ou site.');
  if (email && !isEmail(email)) throw httpError(400, 'E-mail inválido.');
  await OptOut.create({ name, phone: phone || null, email: email || null, website, city: String(req.body.city || '').trim().slice(0, 120) || null, message: String(req.body.message || '').slice(0, 1000) });
  const or = [];
  if (phone && phone.length >= 8) or.push({ phone: { [Op.like]: `%${phone.slice(-8, -4)}%${phone.slice(-4)}` } });
  if (email) or.push({ email });
  if (website) or.push({ website: { [Op.iLike]: `%${website}%` } });
  const leads = or.length ? await Lead.findAll({ where: { [Op.or]: or }, attributes: ['id'] }) : [];
  if (leads.length) {
    const ids = leads.map((l) => l.id);
    await Recipient.update({ status: 'ignorado', error: 'Negócio pediu remoção' }, { where: { leadId: ids, status: 'pendente' } });
    await Lead.destroy({ where: { id: ids } });
  }
  res.json({ ok: true });
}));

module.exports = router;
