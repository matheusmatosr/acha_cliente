const { escapeHtml } = require('./util');

const VARIABLES = ['nome', 'nicho', 'cidade', 'bairro', 'endereco', 'telefone', 'site', 'nota', 'avaliacoes', 'motivo', 'minha_oferta', 'meu_nome', 'minha_empresa'];

const varsFor = (lead = {}, extra = {}) => ({
  nome: lead.name || '',
  nicho: lead.category || '',
  cidade: lead.city || '',
  bairro: lead.district || '',
  endereco: lead.address || '',
  telefone: lead.phone || '',
  site: lead.website || '',
  nota: lead.rating ? String(lead.rating).replace('.', ',') : '',
  avaliacoes: lead.reviews != null ? String(lead.reviews) : '',
  motivo: lead.reason || '',
  minha_oferta: extra.offer || '',
  meu_nome: extra.userName || '',
  minha_empresa: extra.senderName || '',
});

// Troca {variavel} pelo valor; variáveis sem valor somem.
const render = (text, vars) => String(text || '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

// Texto simples -> HTML do e-mail com rodapé e link de descadastro.
const emailHtml = ({ body, signature, companyInfo, unsubscribeUrl }) => {
  const paragraphs = String(body).split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${escapeHtml(p).replace(/\n/g, '<br>')
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#ff5a1f">$1</a>')}</p>`).join('');
  const sig = signature ? `<p style="margin:18px 0 0;color:#374151">${escapeHtml(signature).replace(/\n/g, '<br>')}</p>` : '';
  const foot = `<div style="margin-top:28px;padding-top:12px;border-top:1px solid #e5e7eb;font-size:12px;color:#9ca3af">
    ${companyInfo ? `${escapeHtml(companyInfo).replace(/\n/g, '<br>')}<br>` : ''}
    Não quer mais receber nossos e-mails? <a href="${unsubscribeUrl}" style="color:#9ca3af">Clique aqui para sair da lista</a>.</div>`;
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#111827;max-width:600px">${paragraphs}${sig}${foot}</div>`;
};

const emailText = ({ body, signature, companyInfo, unsubscribeUrl }) => [body, signature, '--', companyInfo, `Para sair da lista: ${unsubscribeUrl}`].filter(Boolean).join('\n\n');

module.exports = { VARIABLES, varsFor, render, emailHtml, emailText };
