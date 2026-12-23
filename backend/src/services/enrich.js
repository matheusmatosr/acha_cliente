const dns = require('dns').promises;
const net = require('net');
const { domainOf, isSocialUrl } = require('./util');

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const JUNK = /(\.png|\.jpe?g|\.gif|\.webp|\.svg|\.css|\.js)$|example\.|sentry|wixpress|domain\.com|email\.com|seuemail|seudominio|godaddy|@2x|\.wix|yourdomain|nome@/i;

// Bloqueia endereços internos (evita usar o servidor para acessar a rede privada).
const isPrivateIp = (ip) => {
  if (net.isIPv6(ip)) return ip === '::1' || /^f[cd]/i.test(ip) || /^fe80/i.test(ip) || ip.startsWith('::ffff:') && isPrivateIp(ip.slice(7));
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
};

const safeFetchText = async (url) => {
  const u = new URL(url);
  if (!['http:', 'https:'].includes(u.protocol)) return '';
  const { address } = await dns.lookup(u.hostname);
  if (isPrivateIp(address)) return '';
  const res = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AchaCliente/1.0)', Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(8000) });
  if (!res.ok || !(res.headers.get('content-type') || '').includes('html')) return '';
  const text = await res.text();
  return text.slice(0, 1500000);
};

const pickEmails = (html, siteDomain) => {
  const decoded = html.replace(/&#64;|\[at\]|\(at\)/gi, '@').replace(/%40/g, '@');
  const found = [...new Set((decoded.match(EMAIL_RE) || []).map((e) => e.toLowerCase().replace(/^mailto:/, '')))].filter((e) => !JUNK.test(e));
  // Prefere o e-mail do mesmo domínio do site.
  return found.sort((a, b) => Number(b.endsWith(siteDomain)) - Number(a.endsWith(siteDomain)));
};

// Visita o site do negócio e procura e-mail e Instagram.
exports.findContacts = async (website) => {
  if (!website || isSocialUrl(website)) return { email: null, instagram: null };
  const base = /^https?:\/\//i.test(website) ? website : `https://${website}`;
  const siteDomain = domainOf(base) || '';
  let instagram = null;
  for (const path of ['', '/contato', '/contact', '/fale-conosco', '/contato/']) {
    try {
      const html = await safeFetchText(path ? new URL(path, base).toString() : base);
      if (!html) continue;
      instagram = instagram || (html.match(/https?:\/\/(www\.)?instagram\.com\/[a-z0-9_.]+/i) || [])[0] || null;
      const emails = pickEmails(html, siteDomain);
      if (emails.length) return { email: emails[0], instagram };
    } catch { /* site fora do ar ou lento: tenta a próxima página */ }
  }
  return { email: null, instagram };
};
