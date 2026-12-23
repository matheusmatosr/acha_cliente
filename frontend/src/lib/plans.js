// Espelho dos planos do backend, para as páginas públicas.
export const ANNUAL_DISCOUNT = 0.2;
// WhatsApp do administrador para pedidos de plano (DDI + DDD + número).
export const SUPPORT_WHATSAPP = '5527992260682';
export const annualPrice = (plan) => Math.round(plan.price * 12 * (1 - ANNUAL_DISCOUNT));

export const PLANS = [
  {
    key: 'free', name: 'Grátis', price: 0, for: 'Para testar na sua região.',
    searches: 4, perSearch: 20, emailDaily: 15, whatsappDaily: 10, team: 1, scheduled: 'none', ai: false, teamPanel: false,
  },
  {
    key: 'essencial', name: 'Essencial', price: 79, for: 'Para quem prospecta sozinho.',
    searches: 25, perSearch: 40, emailDaily: 120, whatsappDaily: 40, team: 1, scheduled: 'none', ai: true, teamPanel: false,
  },
  {
    key: 'profissional', name: 'Profissional', price: 159, for: 'Para prospectar toda semana.', featured: true,
    searches: 80, perSearch: 60, emailDaily: 350, whatsappDaily: null, team: 3, scheduled: 'weekly', ai: true, teamPanel: false,
  },
  {
    key: 'equipe', name: 'Equipe', price: 349, for: 'Para times comerciais.',
    searches: 200, perSearch: 60, emailDaily: 900, whatsappDaily: null, team: 8, scheduled: 'daily', ai: true, teamPanel: true,
  },
];

export const PAID_PLANS = PLANS.filter((p) => p.price > 0);

const SCHEDULED = { none: null, weekly: 'Buscas agendadas semanais', daily: 'Buscas agendadas diárias' };

// Itens do cartão, montados a partir dos limites.
export const planItems = (p) => [
  `<b>${p.searches}</b> buscas por mês`,
  `Até <b>${p.perSearch}</b> empresas por busca`,
  `<b>${p.emailDaily}</b> e-mails por dia`,
  p.whatsappDaily ? `Fila do WhatsApp: ${p.whatsappDaily} por dia` : 'Fila do WhatsApp sem limite diário',
  p.team > 1 ? `Até <b>${p.team}</b> pessoas` : '1 pessoa',
  p.ai ? 'Escrever com IA' : null,
  SCHEDULED[p.scheduled],
  p.teamPanel ? 'Painel de resultados da equipe' : null,
].filter(Boolean);

export const COMPARE = [
  ['Buscas por mês', (p) => p.searches],
  ['Empresas por busca', (p) => p.perSearch],
  ['E-mails por dia', (p) => p.emailDaily],
  ['Fila do WhatsApp por dia', (p) => p.whatsappDaily ?? 'sem limite'],
  ['Pessoas na conta', (p) => p.team],
  ['Sequência com lembrete', () => true],
  ['Verificação de e-mail', () => true],
  ['Funil e exportação CSV', () => true],
  ['Escrever com IA', (p) => p.ai],
  ['Buscas agendadas', (p) => (p.scheduled === 'daily' ? 'diárias' : p.scheduled === 'weekly' ? 'semanais' : false)],
  ['Painel da equipe', (p) => p.teamPanel],
];
