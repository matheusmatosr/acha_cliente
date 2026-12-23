const dns = require('dns').promises;

const cache = new Map();
const TTL = 6 * 60 * 60 * 1000;

// Confere se o domínio do e-mail tem servidor de entrada (MX). Erro de rede conta como ok.
exports.checkEmail = async (email) => {
  const domain = String(email || '').split('@')[1]?.toLowerCase();
  if (!domain) return 'sem_mx';
  const hit = cache.get(domain);
  if (hit && Date.now() - hit.at < TTL) return hit.status;
  let status = 'ok';
  try {
    const mx = await dns.resolveMx(domain);
    // MX nulo (RFC 7505) declara que o domínio não recebe e-mail.
    if (!mx.length || mx.every((m) => !m.exchange || m.exchange === '.')) status = 'sem_mx';
  } catch (error) {
    if (['ENOTFOUND', 'ENODATA', 'ENOTIMP'].includes(error.code)) status = 'sem_mx';
  }
  cache.set(domain, { status, at: Date.now() });
  return status;
};
