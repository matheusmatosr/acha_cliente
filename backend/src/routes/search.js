const router = require('express').Router();
const { Search } = require('../models');
const { verifyToken } = require('../services/auth');
const { NICHES, findNiche } = require('../config/niches');
const { useSearch, releaseSearch, searchesUsed } = require('../services/plan');
const { geocode, reverseGeocode, resolveSource } = require('../services/places');
const { runSearch } = require('../services/searchRunner');
const { handler, httpError } = require('../services/util');

router.use(verifyToken);

router.get('/niches', (req, res) => res.json({
  niches: NICHES.map(({ key, label }) => ({ key, label })),
  sources: { google: !!process.env.GOOGLE_PLACES_API_KEY, osm: true },
  usage: { used: searchesUsed(req.account), limit: req.plan.searchesPerMonth, maxPerSearch: req.plan.maxPerSearch },
}));

router.get('/geocode', handler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 3) return res.json([]);
  res.json(await geocode(q));
}));

router.get('/reverse', handler(async (req, res) => res.json(await reverseGeocode(Number(req.query.lat), Number(req.query.lng)))));

const parseParams = (body) => {
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const radiusKm = Math.min(Math.max(Number(body.radiusKm) || 5, 0.5), 50);
  const term = String(body.term || '').trim().slice(0, 60) || null;
  const niche = term ? 'personalizado' : body.niche;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw httpError(400, 'Escolha o local da busca no mapa.');
  if (!term && !findNiche(niche)) throw httpError(400, 'Escolha um tipo de negócio.');
  return { lat, lng, radiusKm, niche, term, label: String(body.label || '').slice(0, 250) };
};

// Usa uma busca da cota; se a busca falhar, devolve.
const execute = async (req, search) => {
  await useSearch(req.account, req.plan);
  try {
    return await runSearch({ search, account: req.account, plan: req.plan });
  } catch (error) {
    await releaseSearch(req.account);
    throw error;
  }
};

const usageOf = (req) => ({ used: searchesUsed(req.account), limit: req.plan.searchesPerMonth });

// Nova busca por raio: grava a busca e devolve os leads.
router.post('/search', handler(async (req, res) => {
  const params = parseParams(req.body);
  const search = await Search.create({
    ...params, accountId: req.account.id, userId: req.user.id, source: resolveSource(req.body.source),
    nicheLabel: params.term || findNiche(params.niche)?.label,
  });
  try {
    const result = await execute(req, search);
    res.json({ search, ...result, usage: usageOf(req) });
  } catch (error) {
    await search.destroy();
    throw error;
  }
}));

router.get('/searches', handler(async (req, res) => {
  const where = { accountId: req.account.id };
  if (req.query.saved === '1') where.saved = true;
  res.json(await Search.findAll({ where, order: [['createdAt', 'DESC']], limit: 100 }));
}));

router.patch('/searches/:id', handler(async (req, res) => {
  const search = await Search.findOne({ where: { id: req.params.id, accountId: req.account.id } });
  if (!search) throw httpError(404, 'Busca não encontrada.');
  const updates = {};
  if (req.body.name !== undefined) updates.name = String(req.body.name).slice(0, 120);
  if (req.body.saved !== undefined) updates.saved = !!req.body.saved;
  if (req.body.auto !== undefined) {
    const auto = req.body.auto;
    if (!['none', 'weekly', 'daily'].includes(auto)) throw httpError(400, 'Frequência inválida.');
    if (auto !== 'none' && req.plan.scheduled === 'none') throw httpError(402, 'Buscas agendadas estão nos planos Profissional e Equipe.');
    if (auto === 'daily' && req.plan.scheduled !== 'daily') throw httpError(402, 'O agendamento diário está no plano Equipe.');
    updates.auto = auto;
    if (auto !== 'none') updates.saved = true;
  }
  await search.update(updates);
  res.json(search);
}));

router.post('/searches/:id/run', handler(async (req, res) => {
  const search = await Search.findOne({ where: { id: req.params.id, accountId: req.account.id } });
  if (!search) throw httpError(404, 'Busca não encontrada.');
  const result = await execute(req, search);
  res.json({ search, ...result, usage: usageOf(req) });
}));

router.delete('/searches/:id', handler(async (req, res) => {
  await Search.destroy({ where: { id: req.params.id, accountId: req.account.id } });
  res.status(204).end();
}));

module.exports = router;
