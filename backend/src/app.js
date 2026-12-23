require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { sequelize } = require('./models');
const setupDatabase = require('./config/setup');
const billing = require('./routes/billing');

const app = express();
// Em produção, CORS_ORIGIN restringe as chamadas ao domínio do frontend (vírgula separa vários).
const allowedOrigins = (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined));

// Conecta e prepara o banco uma vez por instância.
let ready = null;
const ensureReady = () => {
  if (!ready) {
    ready = (async () => {
      if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET não configurado.');
      await sequelize.authenticate();
      await setupDatabase();
    })().catch((error) => {
      ready = null;
      console.error('Falha ao preparar o banco:', error.message || error.name, error.parent?.code || '');
      throw error;
    });
  }
  return ready;
};

app.get('/api/health', async (req, res) => {
  try {
    await ensureReady();
    res.json({ status: 'ok', database: 'ok' });
  } catch {
    res.status(503).json({ status: 'ok', database: 'indisponível' });
  }
});

app.use(async (req, res, next) => {
  try {
    await ensureReady();
    next();
  } catch {
    res.status(503).json({ error: 'Serviço temporariamente indisponível.' });
  }
});

// A Stripe exige o corpo cru para validar a assinatura do webhook.
app.post('/api/billing/webhook', express.raw({ type: 'application/json' }), billing.webhook);
app.use(express.json({ limit: '2mb' }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/search', require('./routes/search'));
app.use('/api/leads', require('./routes/leads'));
app.use('/api/templates', require('./routes/templates'));
app.use('/api/campaigns', require('./routes/campaigns'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/account', require('./routes/account'));
app.use('/api/billing', billing);
app.use('/api/admin', require('./routes/admin'));
app.use('/api/public', require('./routes/public'));
app.use('/api/cron', require('./routes/cron'));

app.use((req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Conteúdo muito grande.' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido.' });
  console.error(err);
  res.status(500).json({ error: 'Erro interno.' });
});

const PORT = process.env.PORT || 3001;

// Execução local (npm start / npm run dev). Na Vercel o app é apenas exportado.
if (require.main === module && !process.env.VERCEL) {
  ensureReady()
    .then(() => app.listen(PORT, (error) => {
      if (error) {
        console.error(`Não foi possível usar a porta ${PORT}:`, error.message);
        process.exit(1);
      }
      console.log(`API do Acha Cliente em http://localhost:${PORT}`);
    }))
    .catch((error) => {
      console.error('Não foi possível iniciar a API:', error.message);
      process.exit(1);
    });
}

module.exports = app;
