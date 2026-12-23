const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const { User, Account } = require('../models');
const { createAccount, accessError } = require('../services/accounts');
const { signToken, verifyToken, publicUser } = require('../services/auth');
const { getPlan, searchesUsed } = require('../services/plan');
const { handler, httpError, isEmail } = require('../services/util');

const session = (user, account) => ({ token: signToken(user), user: publicUser(user), account: accountView(account) });

const accountView = (account) => {
  const plan = getPlan(account);
  return {
    id: account.id, name: account.name, plan: plan.key, planName: plan.name, billingCycle: account.billingCycle,
    planExpiresAt: account.planExpiresAt, searchesUsed: searchesUsed(account), limits: plan,
  };
};

router.post('/register', handler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!name || !isEmail(email)) throw httpError(400, 'Informe nome e um e-mail válido.');
  if (password.length < 6) throw httpError(400, 'A senha precisa de pelo menos 6 caracteres.');
  if (await User.findOne({ where: { email } })) throw httpError(409, 'Este e-mail já tem conta. Faça login.');
  // Conta nova fica pendente até o administrador liberar.
  await createAccount({ name, email, password: await bcrypt.hash(password, 10), status: 'pendente' });
  res.status(201).json({ pending: true, message: accessError({}, { status: 'pendente' }) });
}));

router.post('/login', handler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const user = await User.findOne({ where: { email }, include: [Account] });
  if (!user || !user.password || !(await bcrypt.compare(String(req.body.password || ''), user.password))) {
    throw httpError(401, 'E-mail ou senha inválidos.');
  }
  const blocked = accessError(user, user.Account);
  if (blocked) throw httpError(403, blocked);
  await user.update({ lastLoginAt: new Date() });
  res.json(session(user, user.Account));
}));

router.post('/google', handler(async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) throw httpError(400, 'Login com Google não configurado.');
  const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken: req.body.credential, audience: process.env.GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch { throw httpError(401, 'Não foi possível validar o login com Google.'); }
  if (!payload.email_verified) throw httpError(401, 'E-mail do Google não verificado.');
  const email = payload.email.toLowerCase();
  let user = await User.findOne({ where: { email }, include: [Account] });
  if (!user) {
    const created = await createAccount({ name: payload.name || email.split('@')[0], email, googleId: payload.sub, status: 'pendente' });
    user = created.user;
    user.Account = created.account;
  } else if (!user.googleId) await user.update({ googleId: payload.sub });
  const blocked = accessError(user, user.Account);
  if (blocked) throw httpError(403, blocked);
  await user.update({ lastLoginAt: new Date() });
  res.json(session(user, user.Account));
}));

router.get('/me', verifyToken, (req, res) => res.json({ user: publicUser(req.user), account: accountView(req.account) }));

router.put('/me', verifyToken, handler(async (req, res) => {
  const updates = {};
  if (req.body.name) updates.name = String(req.body.name).trim();
  if (req.body.newPassword) {
    if (req.user.password && !(await bcrypt.compare(String(req.body.currentPassword || ''), req.user.password))) throw httpError(400, 'Senha atual incorreta.');
    if (String(req.body.newPassword).length < 6) throw httpError(400, 'A nova senha precisa de pelo menos 6 caracteres.');
    updates.password = await bcrypt.hash(String(req.body.newPassword), 10);
  }
  if (req.body.accountName && req.user.role === 'owner') await req.account.update({ name: String(req.body.accountName).trim() });
  await req.user.update(updates);
  res.json({ user: publicUser(req.user), account: accountView(req.account) });
}));

module.exports = router;
module.exports.accountView = accountView;
