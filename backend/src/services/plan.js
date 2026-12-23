const { sequelize, Account } = require('../models');
const { PLANS } = require('../config/plans');
const { DAY, httpError, startOfMonthSP } = require('./util');

const getPlan = (account) => PLANS[account?.plan] || PLANS.free;

// Plano vencido volta para o grátis.
const refreshAccount = async (account) => {
  if (account.plan !== 'free' && account.planExpiresAt && new Date(account.planExpiresAt) < new Date()) {
    await account.update({ plan: 'free', billingCycle: null, planExpiresAt: null });
  }
  return account;
};

const monthKey = () => startOfMonthSP().toISOString().slice(0, 7);

// Buscas feitas no mês (o contador zera quando o mês muda).
const searchesUsed = (account) => (account.searchesPeriod === monthKey() ? account.searchesUsed || 0 : 0);

// Reserva uma busca da cota do mês de forma atômica; falha se acabou.
const useSearch = async (account, plan) => {
  const [rows] = await sequelize.query(
    `UPDATE "Accounts" SET "searchesUsed" = CASE WHEN "searchesPeriod" = :p THEN "searchesUsed" + 1 ELSE 1 END, "searchesPeriod" = :p
     WHERE id = :id AND ("searchesPeriod" IS DISTINCT FROM :p OR "searchesUsed" < :limit) RETURNING "searchesUsed"`,
    { replacements: { id: account.id, p: monthKey(), limit: plan.searchesPerMonth } },
  );
  if (!rows.length) throw httpError(402, `Você usou as ${plan.searchesPerMonth} buscas do mês no plano ${plan.name}. Mude de plano para buscar mais.`);
  Object.assign(account, { searchesUsed: rows[0].searchesUsed, searchesPeriod: monthKey() });
};

// Devolve a busca quando ela falha.
const releaseSearch = (account) => sequelize.query(
  'UPDATE "Accounts" SET "searchesUsed" = GREATEST("searchesUsed" - 1, 0) WHERE id = :id AND "searchesPeriod" = :p',
  { replacements: { id: account.id, p: monthKey() } },
);

const activatePlan = async (accountId, planKey, cycle) => {
  const account = await Account.findByPk(accountId);
  if (!account || !PLANS[planKey] || planKey === 'free') return null;
  const annual = cycle === 'anual';
  const now = new Date();
  const base = account.plan === planKey && account.planExpiresAt && new Date(account.planExpiresAt) > now ? new Date(account.planExpiresAt) : now;
  await account.update({ plan: planKey, billingCycle: annual ? 'anual' : 'mensal', planExpiresAt: new Date(base.getTime() + (annual ? 365 : 30) * DAY) });
  return account;
};

module.exports = { getPlan, refreshAccount, searchesUsed, useSearch, releaseSearch, activatePlan };
