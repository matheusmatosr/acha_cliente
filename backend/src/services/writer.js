const Anthropic = require('@anthropic-ai/sdk');
const { VARIABLES } = require('./template');

exports.aiEnabled = () => !!process.env.ANTHROPIC_API_KEY;

const SYSTEM = `Você escreve mensagens de prospecção B2B em português do Brasil para quem vende a pequenos negócios locais.
Regras:
- Tom educado, direto e humano; nada de exageros, promessas de resultado, números inventados ou urgência falsa.
- E-mail: assunto curto e direto (até 60 caracteres), dizendo o benefício, sem o nome da empresa nem variáveis, e corpo de 60 a 120 palavras, com uma única pergunta no final.
- WhatsApp: no máximo 2 frases curtas, sem assunto.
- Use as variáveis entre chaves quando fizer sentido, exatamente com estes nomes: ${VARIABLES.map((v) => `{${v}}`).join(', ')}.
- Não use links, emojis em excesso nem markdown.
Responda SOMENTE com JSON válido no formato {"name": "...", "subject": "...", "body": "..."} (subject null no WhatsApp).`;

const parseJson = (text) => {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) throw new Error('Resposta da IA fora do formato');
  return JSON.parse(text.slice(start, end + 1));
};

// Gera um modelo de mensagem a partir do que a pessoa vende.
exports.writeTemplate = async ({ offer, audience, tone, channel, followup }) => {
  const client = new Anthropic();
  const brief = [
    `Canal: ${channel === 'whatsapp' ? 'WhatsApp' : 'e-mail'}${followup ? ' (lembrete para quem não respondeu a primeira mensagem)' : ''}`,
    `O que eu vendo: ${offer}`,
    audience ? `Para quem: ${audience}` : null,
    `Tom: ${tone || 'próximo e profissional'}`,
  ].filter(Boolean).join('\n');
  const message = await client.beta.messages.stream({
    model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low' },
    system: SYSTEM,
    messages: [{ role: 'user', content: brief }],
  }).finalMessage();
  if (message.stop_reason === 'refusal') throw new Error('A IA não aceitou este pedido. Reescreva a descrição da oferta.');
  const data = parseJson(message.content.filter((b) => b.type === 'text').map((b) => b.text).join(''));
  return {
    name: String(data.name || 'Modelo escrito com IA').slice(0, 120),
    channel: channel === 'whatsapp' ? 'whatsapp' : 'email',
    subject: channel === 'whatsapp' ? null : String(data.subject || '').slice(0, 200),
    body: String(data.body || '').slice(0, 10000),
  };
};
