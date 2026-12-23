const { Op } = require('sequelize');
const { Lead, OptOut, Setting } = require('../models');
const { searchPlaces, analyze, resolveSource } = require('./places');
const { findNiche } = require('../config/niches');
const { normalizeName, onlyDigits, domainOf } = require('./util');

const loadOptOuts = async () => (await OptOut.findAll()).map((o) => ({
  phone: onlyDigits(o.phone) || null,
  email: o.email ? o.email.toLowerCase() : null,
  website: o.website ? domainOf(o.website) : null,
  name: o.name ? normalizeName(o.name) : null,
  city: o.city ? normalizeName(o.city) : null,
}));

// Executa uma busca e grava os negócios como leads (sem duplicar).
exports.runSearch = async ({ search, account, plan, markNew = false }) => {
  const settings = await Setting.findOne({ where: { accountId: account.id } });
  const source = resolveSource(search.source);
  const places = await searchPlaces({
    lat: search.lat, lng: search.lng, radiusKm: search.radiusKm, niche: search.niche, term: search.term,
    source, max: plan.maxPerSearch, optOuts: await loadOptOuts(),
  });

  const existing = await Lead.findAll({
    where: { accountId: account.id, source, externalId: { [Op.in]: places.map((p) => p.externalId) } },
  });
  const byId = new Map(existing.map((l) => [l.externalId, l]));
  const nicheLabel = search.term || findNiche(search.niche)?.label;
  const toCreate = [];
  const leads = [];

  for (const p of places) {
    const { reason, score, hasWebsite } = analyze(p, settings?.offer);
    const data = { ...p, source, reason, score, hasWebsite, niche: search.niche || 'personalizado', category: p.category && !/^[a-z_]+$/.test(p.category) ? p.category : nicheLabel };
    const found = byId.get(p.externalId);
    if (found) {
      // Atualiza dados públicos sem mexer no funil nem no e-mail achado.
      await found.update({
        phone: data.phone || found.phone, whatsapp: data.whatsapp || found.whatsapp, website: data.website || found.website,
        rating: data.rating ?? found.rating, reviews: data.reviews ?? found.reviews, distanceKm: data.distanceKm,
        email: found.email || data.email, reason, score, hasWebsite,
      });
      leads.push(found);
    } else {
      toCreate.push({ ...data, accountId: account.id, searchId: search.id, isNew: markNew, emailSource: data.email ? 'mapa' : null });
    }
  }
  // Com ignoreDuplicates, linhas ignoradas voltam sem id.
  const created = (toCreate.length ? await Lead.bulkCreate(toCreate, { ignoreDuplicates: true, returning: true }) : []).filter((l) => l.id);
  leads.push(...created);

  await search.update({ resultsCount: places.length, newCount: created.length, lastRunAt: new Date(), source });
  leads.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  return { leads, newCount: created.length, source };
};
