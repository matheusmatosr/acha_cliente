// Funções pequenas usadas em vários pontos.
const DAY = 24 * 60 * 60 * 1000;

const onlyDigits = (v) => String(v || '').replace(/\D/g, '');

// Número no formato do wa.me (55 + DDD + número).
const toWhatsapp = (phone) => {
  let d = onlyDigits(phone);
  if (!d) return null;
  d = d.replace(/^0+/, '');
  if (d.startsWith('55') && d.length >= 12) return d;
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return d.length >= 12 ? d : null;
};

const domainOf = (url) => {
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, '').toLowerCase();
  } catch { return null; }
};

const SOCIAL = /(instagram\.com|facebook\.com|fb\.com|linktr\.ee|wa\.me|whatsapp\.com|bio\.site|beacons\.ai|tiktok\.com|ifood\.com\.br|goo\.gl|g\.page|linkme\.bio)/i;
const isSocialUrl = (url) => !!url && SOCIAL.test(url);

const normalizeName = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const slugify = (text) => normalizeName(text).replace(/\s+/g, '-').slice(0, 50) || 'site';

const haversineKm = (lat1, lng1, lat2, lng2) => {
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// Horário de Brasília (sem horário de verão desde 2019).
const spParts = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', weekday: 'short', hour12: false,
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return { ymd: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) % 24, weekday: get('weekday') };
};

const startOfDaySP = (date = new Date()) => new Date(`${spParts(date).ymd}T00:00:00-03:00`);
const startOfMonthSP = (date = new Date()) => new Date(`${spParts(date).ymd.slice(0, 7)}-01T00:00:00-03:00`);

const isBusinessHours = (date = new Date()) => {
  const { hour, weekday } = spParts(date);
  return !['Sat', 'Sun'].includes(weekday) && hour >= 8 && hour < 18;
};

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());

// Converte erros inesperados em resposta 500 sem vazar detalhes.
const handler = (fn) => async (req, res, next) => {
  try { await fn(req, res, next); } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    // Id que não é número na URL (ex.: /leads/abc): trata como não encontrado.
    if (error.parent?.code === '22P02') return res.status(404).json({ error: 'Registro não encontrado.' });
    console.error(req.method, req.originalUrl, error);
    res.status(500).json({ error: 'Erro interno. Tente novamente.' });
  }
};

const httpError = (status, message) => Object.assign(new Error(message), { status });

module.exports = {
  DAY, onlyDigits, toWhatsapp, domainOf, isSocialUrl, normalizeName, slugify, haversineKm,
  spParts, startOfDaySP, startOfMonthSP, isBusinessHours, escapeHtml, isEmail, handler, httpError,
};
