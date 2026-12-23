const router = require('express').Router();
const { Op } = require('sequelize');
const { Account, User, Lead, OptOut } = require('../models');
const { verifyToken, requireAdmin } = require('../services/auth');
const { PLANS } = require('../config/plans');
const { activatePlan } = require('../services/plan');
const { handler, httpError } = require('../services/util');

router.use(verifyToken, requireAdmin);

router.get('/accounts', handler(async (req, res) => {
  const where = req.query.q ? { name: { [Op.iLike]: `%${req.query.q}%` } } : {};
  const accounts = await Account.findAll({ where, include: [{ model: User, attributes: ['id', 'name', 'email', 'role', 'lastLoginAt'] }], order: [['createdAt', 'DESC']], limit: 300 });
  const counts = await Lead.findAll({ attributes: ['accountId', [Lead.sequelize.fn('COUNT', '*'), 'total']], group: ['accountId'], raw: true });
  const byAccount = Object.fromEntries(counts.map((c) => [c.accountId, Number(c.total)]));
  res.json(accounts.map((a) => ({ ...a.toJSON(), leads: byAccount[a.id] || 0 })));
}));

// Libera plano manualmente (ex.: pagamento por Pix) ou zera a cota de buscas do mês.
router.patch('/accounts/:id', handler(async (req, res) => {
  const account = await Account.findByPk(req.params.id);
  if (!account) throw httpError(404, 'Conta não encontrada.');
  if (req.body.plan) {
    if (!PLANS[req.body.plan]) throw httpError(400, 'Plano inválido.');
    if (req.body.plan === 'free') await account.update({ plan: 'free', planExpiresAt: null, billingCycle: null });
    else await activatePlan(account.id, req.body.plan, req.body.cycle);
  }
  if (req.body.resetSearches) await account.update({ searchesUsed: 0 });
  await account.reload();
  res.json(account);
}));

router.get('/optouts', handler(async (req, res) => res.json(await OptOut.findAll({ order: [['createdAt', 'DESC']], limit: 500 }))));

module.exports = router;
