const { findNiche } = require('../config/niches');
const { haversineKm, isSocialUrl, domainOf, onlyDigits, toWhatsapp, normalizeName, httpError } = require('./util');

const UA = 'AchaCliente/1.0 (prospeccao de negocios locais)';
// Espelhos públicos do Overpass; alguns ficam fora do ar, por isso consultamos vários.
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

const fetchJson = async (url, options = {}, timeoutMs = 30000) => {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

// Endereço/cidade -> coordenadas (Nominatim, OpenStreetMap).
exports.geocode = async (q) => {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=br&limit=6&addressdetails=1&q=${encodeURIComponent(q)}`;
  const rows = await fetchJson(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR' } }, 10000);
  return rows.map((r) => ({ label: r.display_name, lat: Number(r.lat), lng: Number(r.lon) }));
};

exports.reverseGeocode = async (lat, lng) => {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14`;
  const r = await fetchJson(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR' } }, 10000);
  const a = r.address || {};
  return { label: [a.suburb || a.neighbourhood, a.city || a.town || a.village, a.state].filter(Boolean).join(', ') || r.display_name };
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');

// ---------- OpenStreetMap (Overpass) ----------
const searchOsm = async ({ lat, lng, radiusKm, niche, term }) => {
  const meters = Math.round(radiusKm * 1000);
  const n = findNiche(niche);
  const filters = term
    ? [`["name"~"${escapeRegex(term)}",i]["shop"]`, `["name"~"${escapeRegex(term)}",i]["amenity"]`, `["name"~"${escapeRegex(term)}",i]["office"]`, `["name"~"${escapeRegex(term)}",i]["healthcare"]`, `["name"~"${escapeRegex(term)}",i]["craft"]`]
    : n.osm;
  const body = `[out:json][timeout:25];(${filters.map((f) => `nwr${f}(around:${meters},${lat},${lng});`).join('')});out center tags 400;`;
  // Consulta os espelhos em paralelo e usa a primeira resposta válida; se todos falharem, tenta de novo.
  const ask = (url) => fetchJson(url, {
    method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: `data=${encodeURIComponent(body)}`,
  }, 45000).then((json) => { if (!Array.isArray(json?.elements)) throw new Error('resposta inválida'); return json; });
  let data;
  let lastError;
  for (let attempt = 0; attempt < 2 && !data; attempt += 1) {
    if (attempt) await new Promise((r) => setTimeout(r, 2500));
    try { data = await Promise.any(OVERPASS.map(ask)); } catch (error) { lastError = error.errors?.[0] || error; }
  }
  if (!data) throw httpError(502, `Os servidores gratuitos do mapa estão sobrecarregados agora (${lastError?.message}). Tente de novo em alguns minutos ou configure a chave do Google Places.`);

  return (data.elements || []).filter((e) => e.tags?.name).map((e) => {
    const t = e.tags;
    const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', ');
    const website = t.website || t['contact:website'] || t.url || null;
    const instagram = t['contact:instagram'] || null;
    return {
      source: 'osm',
      externalId: `${e.type}/${e.id}`,
      name: t.name,
      category: t.shop || t.amenity || t.office || t.healthcare || t.leisure || t.tourism || t.craft || null,
      address: [street, t['addr:suburb']].filter(Boolean).join(' - ') || null,
      district: t['addr:suburb'] || null,
      city: t['addr:city'] || null,
      lat: e.lat ?? e.center?.lat,
      lng: e.lon ?? e.center?.lon,
      phone: t.phone || t['contact:phone'] || t['contact:mobile'] || t.mobile || null,
      whatsapp: t['contact:whatsapp'] || null,
      website: website || (t['contact:facebook'] ? t['contact:facebook'] : null),
      instagram,
      email: t.email || t['contact:email'] || null,
      rating: null,
      reviews: null,
      mapsUrl: `https://www.openstreetmap.org/${e.type}/${e.id}`,
    };
  });
};

// ---------- Google Places (API New, Text Search) ----------
const FIELDS = ['places.id', 'places.displayName', 'places.formattedAddress', 'places.addressComponents', 'places.location',
  'places.nationalPhoneNumber', 'places.internationalPhoneNumber', 'places.websiteUri', 'places.rating', 'places.userRatingCount',
  'places.primaryTypeDisplayName', 'places.googleMapsUri', 'places.businessStatus', 'nextPageToken'].join(',');

const searchGoogle = async ({ lat, lng, radiusKm, niche, term, max }) => {
  const n = findNiche(niche);
  const textQuery = term || n.google;
  const results = [];
  let pageToken;
  for (let page = 0; page < 3 && results.length < max * 1.5; page += 1) {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': process.env.GOOGLE_PLACES_API_KEY, 'X-Goog-FieldMask': FIELDS },
      body: JSON.stringify({
        textQuery, languageCode: 'pt-BR', regionCode: 'BR', pageSize: 20, pageToken,
        locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: Math.min(radiusKm * 1000, 50000) } },
      }),
      signal: AbortSignal.timeout(20000),
    });
    const data = await res.json();
    if (!res.ok) throw httpError(502, `Google Places: ${data.error?.message || res.status}`);
    for (const p of data.places || []) {
      if (p.businessStatus === 'CLOSED_PERMANENTLY') continue;
      const comp = (type) => p.addressComponents?.find((c) => c.types?.includes(type))?.longText || null;
      results.push({
        source: 'google',
        externalId: p.id,
        name: p.displayName?.text,
        category: p.primaryTypeDisplayName?.text || null,
        address: p.formattedAddress || null,
        district: comp('sublocality') || comp('sublocality_level_1'),
        city: comp('administrative_area_level_2') || comp('locality'),
        lat: p.location?.latitude,
        lng: p.location?.longitude,
        phone: p.nationalPhoneNumber || p.internationalPhoneNumber || null,
        whatsapp: null,
        website: p.websiteUri || null,
        instagram: null,
        email: null,
        rating: p.rating ?? null,
        reviews: p.userRatingCount ?? null,
        mapsUrl: p.googleMapsUri || null,
      });
    }
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return results;
};

exports.resolveSource = (source) => {
  if (source === 'google' && process.env.GOOGLE_PLACES_API_KEY) return 'google';
  if (source === 'osm') return 'osm';
  return process.env.GOOGLE_PLACES_API_KEY ? 'google' : 'osm';
};

// Motivo da abordagem e prioridade (0-100), conforme o que o usuário vende.
exports.analyze = (place, offer = 'outro') => {
  const reasons = [];
  let score = 0;
  const social = isSocialUrl(place.website);
  const hasWebsite = !!place.website && !social;
  const lowRating = place.rating != null && place.rating < 4.2;
  const fewReviews = place.reviews != null && place.reviews < 20;
  const add = (text, points) => { reasons.push(text); score += points; };

  if (offer === 'site') {
    if (!place.website) add('Sem site próprio: quem pesquisa no Google não encontra uma página do negócio.', 40);
    else if (social) add(`Usa só rede social como site (${domainOf(place.website)}).`, 30);
  } else if (offer === 'marketing') {
    if (lowRating) add(`Nota ${String(place.rating).replace('.', ',')} no Google: reputação para trabalhar.`, 25);
    if (fewReviews) add(`Só ${place.reviews} avaliações: pouca prova social.`, 20);
    if (!hasWebsite) add('Presença online fraca: sem site próprio.', 15);
  } else if (offer === 'ia') {
    if (place.phone || place.whatsapp) add('Atende por telefone/WhatsApp: automação ajudaria a responder fora do horário.', 25);
    if (!hasWebsite) add('Sem site: pedidos e dúvidas chegam só por mensagem.', 15);
  } else if (offer === 'sistema') {
    if (place.reviews != null && place.reviews >= 50) add(`${place.reviews} avaliações: movimento alto, rotina que pede organização.`, 25);
    if (!hasWebsite) add('Sem site: provavelmente agenda e pedidos ainda são manuais.', 15);
  } else {
    if (!hasWebsite) add('Sem site próprio.', 15);
    if (lowRating) add(`Nota ${String(place.rating).replace('.', ',')} no Google.`, 10);
  }

  if (place.email) add('E-mail público disponível.', 15);
  if (place.phone || place.whatsapp) score += 10; else reasons.push('Sem telefone público.');
  if (!reasons.length) reasons.push('Negócio ativo na região.');
  return { reason: reasons.slice(0, 3).join(' '), score: Math.min(score, 100), hasWebsite };
};

// Remove negócios que pediram para sair da base.
const isOptedOut = (place, optOuts) => optOuts.some((o) => {
  if (o.phone && onlyDigits(place.phone).endsWith(o.phone.slice(-8)) && o.phone.length >= 8) return true;
  if (o.email && place.email && o.email.toLowerCase() === place.email.toLowerCase()) return true;
  if (o.website && place.website && domainOf(place.website) === o.website) return true;
  if (o.name && normalizeName(place.name) === o.name && (!o.city || !place.city || normalizeName(place.city) === o.city)) return true;
  return false;
});

exports.searchPlaces = async ({ lat, lng, radiusKm, niche, term, source, max, optOuts = [] }) => {
  const raw = source === 'google'
    ? await searchGoogle({ lat, lng, radiusKm, niche, term, max })
    : await searchOsm({ lat, lng, radiusKm, niche, term });
  const seen = new Set();
  return raw
    .filter((p) => p.name && p.lat != null && p.lng != null)
    .map((p) => ({ ...p, whatsapp: toWhatsapp(p.whatsapp || p.phone), distanceKm: Math.round(haversineKm(lat, lng, p.lat, p.lng) * 100) / 100 }))
    .filter((p) => p.distanceKm <= radiusKm && !seen.has(p.externalId) && seen.add(p.externalId))
    .filter((p) => !isOptedOut(p, optOuts))
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, max);
};
