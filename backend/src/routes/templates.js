const router = require('express').Router();
const { Template, Campaign } = require('../models');
const { verifyToken } = require('../services/auth');
const { VARIABLES } = require('../services/template');
const { aiEnabled, writeTemplate } = require('../services/writer');
const { handler, httpError } = require('../services/util');

router.use(verifyToken);

router.get('/', handler(async (req, res) => {
  const where = { accountId: req.account.id };
  if (req.query.channel) where.channel = req.query.channel;
  res.json({ templates: await Template.findAll({ where, order: [['createdAt', 'ASC']] }), variables: VARIABLES, ai: { enabled: aiEnabled(), allowed: req.plan.aiWriter } });
}));

const parse = (body) => {
  const name = String(body.name || '').trim();
  const channel = body.channel === 'whatsapp' ? 'whatsapp' : 'email';
  const text = String(body.body || '').trim();
  if (!name || !text) throw httpError(400, 'Preencha o nome e o texto do modelo.');
  if (channel === 'email' && !String(body.subject || '').trim()) throw httpError(400, 'Informe o assunto do e-mail.');
  return { name: name.slice(0, 120), channel, subject: channel === 'email' ? String(body.subject).trim().slice(0, 200) : null, body: text.slice(0, 10000) };
};

// Rascunho escrito pela IA (não salva: o painel mostra para revisar).
router.post('/ai', handler(async (req, res) => {
  if (!req.plan.aiWriter) throw httpError(402, 'Escrever com IA está nos planos pagos.');
  if (!aiEnabled()) throw httpError(400, 'A IA não está configurada neste servidor (ANTHROPIC_API_KEY).');
  const offer = String(req.body.offer || '').trim().slice(0, 500);
  if (offer.length < 5) throw httpError(400, 'Conte em uma frase o que você vende.');
  try {
    res.json(await writeTemplate({
      offer, audience: String(req.body.audience || '').slice(0, 200), tone: String(req.body.tone || '').slice(0, 60),
      channel: req.body.channel, followup: !!req.body.followup,
    }));
  } catch (error) {
    throw httpError(502, error.status ? 'A IA está indisponível agora. Tente de novo em instantes.' : error.message);
  }
}));

router.post('/', handler(async (req, res) => res.status(201).json(await Template.create({ ...parse(req.body), accountId: req.account.id }))));

router.put('/:id', handler(async (req, res) => {
  const t = await Template.findOne({ where: { id: req.params.id, accountId: req.account.id } });
  if (!t) throw httpError(404, 'Modelo não encontrado.');
  await t.update(parse(req.body));
  res.json(t);
}));

router.delete('/:id', handler(async (req, res) => {
  const inUse = await Campaign.count({ where: { accountId: req.account.id, status: ['ativa', 'pausada', 'rascunho'], templateId: req.params.id } });
  if (inUse) throw httpError(409, 'Este modelo está em uso por uma campanha.');
  await Template.destroy({ where: { id: req.params.id, accountId: req.account.id } });
  res.status(204).end();
}));

module.exports = router;
