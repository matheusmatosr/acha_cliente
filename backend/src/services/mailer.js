const nodemailer = require('nodemailer');
const { decrypt } = require('./crypto');
const { httpError } = require('./util');

exports.hasSmtp = (s) => !!(s && s.smtpHost && s.smtpUser && s.smtpPass);

exports.createTransport = (s) => {
  if (!exports.hasSmtp(s)) throw httpError(400, 'Configure o envio de e-mail (SMTP) em Configurações.');
  let pass = decrypt(s.smtpPass) || '';
  // Senha de app do Google vem como "abcd efgh ijkl mnop"; o login espera sem espaços.
  if (/gmail|googlemail/i.test(s.smtpHost || '')) pass = pass.replace(/\s+/g, '');
  return nodemailer.createTransport({
    host: s.smtpHost,
    port: s.smtpPort || (s.smtpSecure ? 465 : 587),
    secure: !!s.smtpSecure,
    auth: { user: (s.smtpUser || '').trim(), pass },
    connectionTimeout: 15000,
    greetingTimeout: 10000,
  });
};

exports.fromAddress = (s) => {
  const email = s.senderEmail || s.smtpUser;
  return s.senderName ? `"${s.senderName.replace(/"/g, '')}" <${email}>` : email;
};
