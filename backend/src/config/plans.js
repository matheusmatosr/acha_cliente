// Limites de cada plano (sem créditos: cada recurso tem a sua cota). null = sem teto.
const PLANS = {
  free: {
    key: 'free', name: 'Grátis', price: 0, searchesPerMonth: 4, maxPerSearch: 20, emailDaily: 15,
    whatsappDaily: 10, team: 1, scheduled: 'none', aiWriter: false, teamPanel: false,
  },
  essencial: {
    key: 'essencial', name: 'Essencial', price: 79, searchesPerMonth: 25, maxPerSearch: 40, emailDaily: 120,
    whatsappDaily: 40, team: 1, scheduled: 'none', aiWriter: true, teamPanel: false,
  },
  profissional: {
    key: 'profissional', name: 'Profissional', price: 159, searchesPerMonth: 80, maxPerSearch: 60, emailDaily: 350,
    whatsappDaily: null, team: 3, scheduled: 'weekly', aiWriter: true, teamPanel: false,
  },
  equipe: {
    key: 'equipe', name: 'Equipe', price: 349, searchesPerMonth: 200, maxPerSearch: 60, emailDaily: 900,
    whatsappDaily: null, team: 8, scheduled: 'daily', aiWriter: true, teamPanel: true,
  },
};

// Anual: 20% de desconto sobre 12 mensalidades.
const ANNUAL_DISCOUNT = 0.2;
const annualPrice = (plan) => Math.round(plan.price * 12 * (1 - ANNUAL_DISCOUNT));

module.exports = { PLANS, ANNUAL_DISCOUNT, annualPrice };
