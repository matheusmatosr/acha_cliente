export const STATUSES = [
  { key: 'novo', label: 'Novo', color: '#64748b' },
  { key: 'contatado', label: 'Contatado', color: '#2563eb' },
  { key: 'respondeu', label: 'Respondeu', color: '#7c3aed' },
  { key: 'negociando', label: 'Negociando', color: '#d97706' },
  { key: 'fechado', label: 'Fechado', color: '#16a34a' },
  { key: 'perdido', label: 'Perdido', color: '#dc2626' },
];
export const statusOf = (k) => STATUSES.find((s) => s.key === k) || STATUSES[0];

export const money = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const num = (v) => Number(v || 0).toLocaleString('pt-BR');
export const km = (v) => (v == null ? '' : `${String(Math.round(v * 10) / 10).replace('.', ',')} km`);
export const date = (v) => (v ? new Date(v).toLocaleDateString('pt-BR') : '');
export const dateTime = (v) => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');
export const ago = (v) => {
  if (!v) return '';
  const s = (Date.now() - new Date(v)) / 1000;
  if (s < 60) return 'agora';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  return `há ${Math.floor(s / 86400)} d`;
};

export const waNumber = (lead) => {
  let d = String(lead?.whatsapp || lead?.phone || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!d) return null;
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return d.length >= 12 ? d : null;
};
export const waLink = (lead, text = '') => {
  const n = waNumber(lead);
  return n ? `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ''}` : null;
};

// Mesmas variáveis do backend, para prévia no navegador.
export const renderTemplate = (text, lead = {}, extra = {}) => {
  const vars = {
    nome: lead.name || '', nicho: lead.category || '', cidade: lead.city || '', bairro: lead.district || '', endereco: lead.address || '',
    telefone: lead.phone || '', site: lead.website || '', nota: lead.rating ? String(lead.rating).replace('.', ',') : '',
    avaliacoes: lead.reviews != null ? String(lead.reviews) : '', motivo: lead.reason || '', minha_oferta: extra.offer || '',
    meu_nome: extra.userName || '', minha_empresa: extra.senderName || '',
  };
  return String(text || '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
};

