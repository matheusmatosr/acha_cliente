const router = require('express').Router();
const { Op } = require('sequelize');
const { Search, Account } = require('../models');
const { processQueue } = require('../services/queue');
const { runSearch } = require('../services/searchRunner');
const { refreshAccount, getPlan, useSearch, releaseSearch } = require('../services/plan');
const { DAY } = require('../services/util');

// Protegido por CRON_SECRET (Supabase pg_cron ou Vercel Cron).
const authorized = (req) => {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return req.headers.authorization === `Bearer ${secret}` || req.query.secret === secret;
};

// Buscas agendadas: roda as que estão no prazo (até 3 por chamada).
const runScheduled = async () => {
  const now = Date.now();
  const due = await Search.findAll({
    where: {
      auto: { [Op.ne]: 'none' },
      [Op.or]: [{ lastRunAt: null }, { lastRunAt: { [Op.lt]: new Date(now - DAY + 10 * 60000) } }],
    },
    order: [['lastRunAt', 'ASC NULLS FIRST']], limit: 20,
  });
  const results = [];
  for (const search of due) {
    if (results.length >= 3) break;
    const wait = search.auto === 'weekly' ? 7 * DAY : DAY;
    if (search.lastRunAt && now - new Date(search.lastRunAt) < wait - 10 * 60000) continue;
    const account = await refreshAccount(await Account.findByPk(search.accountId));
    if (account.status !== 'ativo') continue;
    const plan = getPlan(account);
    // Plano caiu: reduz ou desliga o agendamento.
    if (plan.scheduled === 'none' || (search.auto === 'daily' && plan.scheduled !== 'daily')) {
      await search.update({ auto: plan.scheduled === 'weekly' ? 'weekly' : 'none' });
      continue;
    }
    try {
      await useSearch(account, plan);
    } catch {
      await search.update({ lastRunAt: new Date() });
      results.push({ searchId: search.id, skipped: 'cota de buscas do mês esgotada' });
      continue;
    }
    try {
      const r = await runSearch({ search, account, plan, markNew: true });
      results.push({ searchId: search.id, newCount: r.newCount });
    } catch (error) {
      await releaseSearch(account);
      results.push({ searchId: search.id, error: error.message });
    }
  }
  return results;
};

const run = async (req, res) => {
  if (!authorized(req)) return res.status(401).json({ error: 'Não autorizado.' });
  const emails = await processQueue();
  const scheduled = await runScheduled();
  res.json({ ok: true, emails, scheduled, at: new Date() });
};

router.get('/process', run);
router.post('/process', run);

module.exports = router;
