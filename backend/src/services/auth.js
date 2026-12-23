const jwt = require('jsonwebtoken');
const { User, Account } = require('../models');
const { refreshAccount, getPlan } = require('./plan');
const { accessError } = require('./accounts');

exports.signToken = (user) => jwt.sign({ id: user.id, accountId: user.accountId }, process.env.JWT_SECRET, { expiresIn: '7d' });

// Carrega usuário e conta do banco a cada requisição (plano e papel sempre atuais).
exports.verifyToken = async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'Faça login para continuar.' });
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET); } catch {
    return res.status(401).json({ error: 'Sessão expirada. Entre novamente.' });
  }
  try {
    const user = await User.findByPk(payload.id, { include: [Account] });
    if (!user || !user.Account) return res.status(401).json({ error: 'Sessão expirada. Entre novamente.' });
    // Conta pendente ou bloqueada perde a sessão na hora.
    const blocked = accessError(user, user.Account);
    if (blocked) return res.status(401).json({ error: blocked });
    await refreshAccount(user.Account);
    req.user = user;
    req.account = user.Account;
    req.plan = getPlan(user.Account);
    next();
  } catch (error) {
    console.error('verifyToken', error);
    res.status(500).json({ error: 'Erro ao validar a sessão.' });
  }
};

exports.requireOwner = (req, res, next) => (req.user.role === 'owner' || req.user.isAdmin
  ? next() : res.status(403).json({ error: 'Só o dono da conta pode fazer isso.' }));

exports.requireAdmin = (req, res, next) => (req.user.isAdmin
  ? next() : res.status(403).json({ error: 'Acesso restrito ao administrador.' }));

exports.publicUser = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role, isAdmin: user.isAdmin });
