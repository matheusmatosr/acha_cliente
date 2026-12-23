const router = require('express').Router();
const { Setting } = require('../models');
const { verifyToken, requireOwner } = require('../services/auth');
const { encrypt } = require('../services/crypto');
const { createTransport, fromAddress } = require('../services/mailer');
const { emailHtml } = require('../services/template');
const { handler, httpError, isEmail } = require('../services/util');

router.use(verifyToken);

// Nunca devolve a senha SMTP: só se ela existe.
const view = (s) => {
  const { smtpPass, ...rest } = s.toJSON();
  return { ...rest, hasSmtpPass: !!smtpPass };
};

const getSettings = async (accountId) => (await Setting.findOne({ where: { accountId } })) || Setting.create({ accountId });

router.get('/', handler(async (req, res) => res.json(view(await getSettings(req.account.id)))));

router.put('/', requireOwner, handler(async (req, res) => {
  const s = await getSettings(req.account.id);
  const b = req.body;
  const updates = {};
  for (const k of ['offer', 'offerDescription', 'senderName', 'signature', 'companyInfo', 'smtpHost', 'smtpUser']) {
    if (b[k] !== undefined) updates[k] = String(b[k] || '').trim().slice(0, 2000) || null;
  }
  for (const k of ['senderEmail', 'replyTo']) {
    if (b[k] !== undefined) {
      if (b[k] && !isEmail(b[k])) throw httpError(400, 'E-mail inválido em remetente/responder para.');
      updates[k] = b[k] ? String(b[k]).trim().toLowerCase() : null;
    }
  }
  if (b.smtpPort !== undefined) updates.smtpPort = Number(b.smtpPort) || null;
  if (b.smtpSecure !== undefined) updates.smtpSecure = !!b.smtpSecure;
  if (b.smtpPass) updates.smtpPass = encrypt(String(b.smtpPass));
  if (b.intervalSeconds !== undefined) updates.intervalSeconds = Math.max(30, Number(b.intervalSeconds) || 120);
  if (b.dailyLimit !== undefined) updates.dailyLimit = Math.max(1, Number(b.dailyLimit) || 100);
  if (b.businessHoursOnly !== undefined) updates.businessHoursOnly = !!b.businessHoursOnly;
  await s.update(updates);
  res.json(view(s));
}));

router.post('/test-email', requireOwner, handler(async (req, res) => {
  const s = await getSettings(req.account.id);
  const transporter = createTransport(s);
  try {
    await transporter.verify();
    await transporter.sendMail({
      from: fromAddress(s), to: req.user.email, subject: 'Teste do Acha Cliente: seu e-mail está funcionando',
      html: emailHtml({ body: `Olá, ${req.user.name}!\n\nSe você recebeu esta mensagem, o envio de e-mails está configurado corretamente.`, signature: s.signature, companyInfo: s.companyInfo, unsubscribeUrl: '#' }),
    });
  } catch (error) {
    throw httpError(400, `Falha no envio: ${error.message}`);
  }
  res.json({ ok: true, to: req.user.email });
}));

module.exports = router;
