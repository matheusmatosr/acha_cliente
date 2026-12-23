const router = require('express').Router();
const { Op } = require('sequelize');
const { Account, User, Lead, OptOut } = require('../models');
const { verifyToken, requireAdmin } = require('../services/auth');
const { PLANS } = require('../config/plans');
const { activatePlan } = require('../services/plan');
const { deleteAccountData } = require('../services/accounts');
const { handler, httpError } = require('../services/util');

router.use(verifyToken, requireAdmin);

const STATUSES = ['pendente', 'ativo', 'bloqueado'];

// Contador do menu: cadastros aguardando liberação.
router.get('/pending', handler(async (req, res) => res.json({ count: await Account.count({ where: { status: 'pendente' } }) })));

router.get('/accounts', handler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const where = {};
  if (STATUSES.includes(req.query.status)) where.status = req.query.status;
  // Busca pelo nome da conta ou pelo nome/e-mail de quem usa.
  if (q) where[Op.or] = [{ name: { [Op.iLike]: `%${q}%` } }, { '$Users.email$': { [Op.iLike]: `%${q}%` } }, { '$Users.name$': { [Op.iLike]: `%${q}%` } }];
  const accounts = await Account.findAll({ where, include: [{ model: User, attributes: ['id', 'name', 'email', 'role', 'isAdmin', 'lastLoginAt', 'createdAt'] }], order: [['createdAt', 'DESC']], limit: 300, subQuery: false });
  const counts = await Lead.findAll({ attributes: ['accountId', [Lead.sequelize.fn('COUNT', '*'), 'total']], group: ['accountId'], raw: true });
  const byAccount = Object.fromEntries(counts.map((c) => [c.accountId, Number(c.total)]));
  const totals = Object.fromEntries(await Promise.all(STATUSES.map(async (st) => [st, await Account.count({ where: { status: st } })])));
  res.json({ accounts: accounts.map((a) => ({ ...a.toJSON(), leads: byAccount[a.id] || 0 })), totals });
}));

const isAdminAccount = async (account) => !!(await User.count({ where: { accountId: account.id, isAdmin: true } }));

// Libera plano manualmente (ex.: pagamento por Pix) ou zera a cota de buscas do mês.
router.patch('/accounts/:id', handler(async (req, res) => {
  const account = await Account.findByPk(req.params.id);
  if (!account) throw httpError(404, 'Conta não encontrada.');
  if (req.body.status) {
    if (!STATUSES.includes(req.body.status)) throw httpError(400, 'Situação inválida.');
    if (req.body.status !== 'ativo' && await isAdminAccount(account)) throw httpError(400, 'A conta do administrador não pode ser bloqueada.');
    await account.update({ status: req.body.status });
  }
  if (req.body.plan) {
    if (!PLANS[req.body.plan]) throw httpError(400, 'Plano inválido.');
    if (req.body.plan === 'free') await account.update({ plan: 'free', planExpiresAt: null, billingCycle: null });
    else await activatePlan(account.id, req.body.plan, req.body.cycle);
  }
  if (req.body.resetSearches) await account.update({ searchesUsed: 0 });
  await account.reload();
  res.json(account);
}));

router.delete('/accounts/:id', handler(async (req, res) => {
  const account = await Account.findByPk(req.params.id);
  if (!account) throw httpError(404, 'Conta não encontrada.');
  if (await isAdminAccount(account)) throw httpError(400, 'A conta do administrador não pode ser excluída.');
  await deleteAccountData(account.id);
  res.status(204).end();
}));

router.get('/optouts', handler(async (req, res) => res.json(await OptOut.findAll({ order: [['createdAt', 'DESC']], limit: 500 }))));

module.exports = router;
