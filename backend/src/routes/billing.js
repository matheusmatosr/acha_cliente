const router = require('express').Router();
const { verifyToken, requireOwner } = require('../services/auth');
const { PLANS, ANNUAL_DISCOUNT, annualPrice } = require('../config/plans');
const { activatePlan } = require('../services/plan');
const { handler, httpError } = require('../services/util');

const stripe = () => (process.env.STRIPE_SECRET_KEY ? require('stripe')(process.env.STRIPE_SECRET_KEY) : null);
const appUrl = () => (process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, '');

router.get('/plans', (req, res) => res.json({
  plans: Object.values(PLANS).filter((p) => p.key !== 'free'), annualDiscount: ANNUAL_DISCOUNT, online: !!process.env.STRIPE_SECRET_KEY,
}));

// Checkout da Stripe (cartão ou boleto) para 30 dias ou 12 meses.
router.post('/checkout', verifyToken, requireOwner, handler(async (req, res) => {
  const s = stripe();
  if (!s) throw httpError(400, 'O pagamento online ainda não está ativo. Fale com o suporte para liberar seu plano.');
  const plan = PLANS[req.body.plan];
  if (!plan || plan.key === 'free') throw httpError(400, 'Plano inválido.');
  const cycle = req.body.cycle === 'anual' ? 'anual' : 'mensal';
  const amount = (cycle === 'anual' ? annualPrice(plan) : plan.price) * 100;
  const session = await s.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card', 'boleto'],
    customer_email: req.user.email,
    line_items: [{ quantity: 1, price_data: { currency: 'brl', unit_amount: amount, product_data: { name: `Acha Cliente ${plan.name} (${cycle === 'anual' ? '12 meses' : '30 dias'})` } } }],
    metadata: { accountId: String(req.account.id), plan: plan.key, cycle },
    success_url: `${appUrl()}/app/plano?pagamento=ok`,
    cancel_url: `${appUrl()}/app/plano?pagamento=cancelado`,
  });
  res.json({ url: session.url });
}));

// Webhook (corpo cru): libera o plano quando o pagamento é confirmado.
const webhook = async (req, res) => {
  const s = stripe();
  if (!s || !process.env.STRIPE_WEBHOOK_SECRET) return res.status(400).end();
  let event;
  try {
    event = s.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET);
  } catch (error) {
    return res.status(400).send(`Webhook inválido: ${error.message}`);
  }
  const session = event.data.object;
  const paid = (event.type === 'checkout.session.completed' && session.payment_status === 'paid') || event.type === 'checkout.session.async_payment_succeeded';
  if (paid && session.metadata?.accountId) {
    await activatePlan(Number(session.metadata.accountId), session.metadata.plan, session.metadata.cycle);
  }
  res.json({ received: true });
};

module.exports = router;
module.exports.webhook = webhook;
