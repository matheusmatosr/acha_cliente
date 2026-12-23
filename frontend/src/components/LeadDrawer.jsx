import { useEffect, useState } from 'react';
import Modal from './Modal';
import StatusPills from './StatusPills';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { dateTime, km, renderTemplate, waLink } from '../lib/format';
import { ArrowLeftRight, Mail, MessageCircle, StickyNote, Phone, X, ExternalLink, Circle } from 'lucide-react';

const EVENT_ICON = { status: ArrowLeftRight, email: Mail, whatsapp: MessageCircle, note: StickyNote, call: Phone };

// Ficha lateral com tudo sobre uma empresa.
export default function LeadDrawer({ leadId, onClose, onChange, onDelete }) {
  const { user } = useAuth();
  const toast = useToast();
  const [lead, setLead] = useState(null);
  const [edit, setEdit] = useState(null);
  const [note, setNote] = useState('');
  const [templates, setTemplates] = useState([]);
  const [mail, setMail] = useState(null);
  const [busy, setBusy] = useState('');
  const [sender, setSender] = useState({});

  const load = () => api(`/leads/${leadId}`).then(setLead).catch((e) => toast(e.message, 'error'));
  useEffect(() => {
    load();
    api('/templates').then((r) => setTemplates(r.templates));
    api('/settings').then((st) => setSender({ senderName: st.senderName, offer: st.offerDescription })).catch(() => {});
  }, [leadId]); // eslint-disable-line

  const patch = async (body, msg) => {
    try {
      const updated = await api(`/leads/${leadId}`, { method: 'PATCH', body });
      onChange?.(updated);
      await load();
      if (msg) toast(msg);
      return updated;
    } catch (e) { toast(e.message, 'error'); return null; }
  };

  if (!lead) return <Modal drawer onClose={onClose}><div className="page-loading"><span className="spinner" /></div></Modal>;

  const extra = { userName: user.name, ...sender };
  const waTemplate = templates.find((t) => t.channel === 'whatsapp');
  const waText = waTemplate ? renderTemplate(waTemplate.body, lead, extra) : '';
  const wa = waLink(lead, waText);

  const openWhatsapp = async () => {
    window.open(wa, '_blank', 'noopener');
    try { const r = await api(`/leads/${lead.id}/whatsapp`, { method: 'POST' }); onChange?.(r.lead); load(); } catch (e) { toast(e.message, 'error'); }
  };

  const findEmail = async () => {
    setBusy('email');
    try {
      const [r] = await api('/leads/enrich', { method: 'POST', body: { ids: [lead.id] } });
      if (r?.emailStatus === 'sem_mx') toast(`E-mail ${r.email} encontrado, mas o domínio não recebe mensagens.`, 'error');
      else toast(r?.email ? `E-mail encontrado: ${r.email}` : 'Nenhum e-mail encontrado no site.', r?.email ? 'ok' : 'error');
      load();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };

  const addNote = async () => {
    if (!note.trim()) return;
    try { await api(`/leads/${lead.id}/events`, { method: 'POST', body: { type: 'note', description: note } }); setNote(''); load(); } catch (e) { toast(e.message, 'error'); }
  };

  const openMail = () => {
    const t = templates.find((x) => x.channel === 'email');
    if (!t) return toast('Crie um modelo de e-mail primeiro.', 'error');
    setMail({ templateId: t.id, subject: renderTemplate(t.subject, lead, extra), body: renderTemplate(t.body, lead, extra) });
  };

  const sendMail = async () => {
    setBusy('mail');
    try {
      await api('/campaigns/send-one', { method: 'POST', body: { leadId: lead.id, ...mail } });
      toast('E-mail enviado!');
      setMail(null);
      load();
      onChange?.({ ...lead, status: lead.status === 'novo' ? 'contatado' : lead.status });
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(''); }
  };

  const remove = async () => {
    if (!confirm(`Excluir ${lead.name} do funil?`)) return;
    await api(`/leads/${lead.id}`, { method: 'DELETE' });
    onDelete?.(lead.id);
    onClose();
  };

  return (
    <Modal drawer onClose={onClose}>
      <div className="lead-head">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <h2>{lead.name}</h2>
            <div className="small muted">{[lead.category, lead.city, km(lead.distanceKm)].filter(Boolean).join(' · ')}</div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Fechar"><X size={18} /></button>
        </div>
        <div className="row mt" style={{ gap: 6 }}>
          {wa && <button className="btn btn-wa btn-sm" onClick={openWhatsapp}>WhatsApp</button>}
          {lead.email && <button className="btn btn-dark btn-sm" onClick={openMail}>Enviar e-mail</button>}
          {!lead.email && lead.website && <button className="btn btn-light btn-sm" onClick={findEmail} disabled={busy === 'email'}>{busy === 'email' && <span className="spinner" />}Procurar e-mail</button>}
        </div>
      </div>

      <div className="lead-section">
        <h4>Etapa do funil</h4>
        <StatusPills value={lead.status} onChange={(s) => patch({ status: s }, 'Etapa atualizada.')} />
      </div>

      <div className="lead-section">
        <h4>Por que abordar</h4>
        <p className="small" style={{ margin: 0 }}>{lead.reason}</p>
        <div className="row mt" style={{ gap: 6 }}>
          <span className="badge badge-brand">Prioridade {lead.score}</span>
          {!lead.hasWebsite && <span className="badge badge-warn">Sem site próprio</span>}
          {lead.rating && <span className="badge">★ {String(lead.rating).replace('.', ',')} ({lead.reviews || 0})</span>}
        </div>
      </div>

      <div className="lead-section">
        <h4 className="row" style={{ justifyContent: 'space-between' }}>Contato {!edit && <button className="btn btn-ghost btn-sm" onClick={() => setEdit({ phone: lead.phone || '', email: lead.email || '', website: lead.website || '', instagram: lead.instagram || '', address: lead.address || '' })}>Editar</button>}</h4>
        {edit ? (
          <div>
            {['phone', 'email', 'website', 'instagram', 'address'].map((k) => (
              <label key={k} className="field"><span>{{ phone: 'Telefone', email: 'E-mail', website: 'Site', instagram: 'Instagram', address: 'Endereço' }[k]}</span>
                <input className="input" value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></label>
            ))}
            <div className="row"><button className="btn btn-primary btn-sm" onClick={async () => { if (await patch(edit, 'Contato salvo.')) setEdit(null); }}>Salvar</button><button className="btn btn-ghost btn-sm" onClick={() => setEdit(null)}>Cancelar</button></div>
          </div>
        ) : (
          <dl className="kv">
            <dt>Telefone</dt><dd>{lead.phone || '—'}</dd>
            <dt>E-mail</dt><dd>{lead.email ? <>{lead.email}{lead.emailSource && <span className="tiny muted"> ({lead.emailSource})</span>}{lead.emailStatus === 'sem_mx' && <span className="badge badge-err" style={{ marginLeft: 6 }}>domínio não recebe e-mail</span>}{lead.emailStatus === 'ok' && <span className="badge badge-ok" style={{ marginLeft: 6 }}>verificado</span>}</> : "—"}</dd>
            <dt>Site</dt><dd>{lead.website ? <a href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`} target="_blank" rel="noreferrer">{lead.website}</a> : '—'}</dd>
            {lead.instagram && <><dt>Instagram</dt><dd><a href={lead.instagram} target="_blank" rel="noreferrer">{lead.instagram}</a></dd></>}
            <dt>Endereço</dt><dd>{lead.address || lead.city || '—'}</dd>
            {lead.mapsUrl && <><dt>Mapa</dt><dd><a href={lead.mapsUrl} target="_blank" rel="noreferrer">Abrir no mapa <ExternalLink size={12} /></a></dd></>}
          </dl>
        )}
      </div>

      <div className="lead-section">
        <h4>Negócio</h4>
        <label className="field"><span>Valor da venda (R$)</span>
          <input className="input" type="number" min="0" step="0.01" defaultValue={lead.value ?? ''} onBlur={(e) => String(e.target.value) !== String(lead.value ?? '') && patch({ value: e.target.value }, 'Valor salvo.')} /></label>
        <label className="field"><span>Anotações fixas</span>
          <textarea className="textarea" style={{ minHeight: 70 }} defaultValue={lead.notes || ''} onBlur={(e) => e.target.value !== (lead.notes || '') && patch({ notes: e.target.value }, 'Anotação salva.')} /></label>
      </div>

      <div className="lead-section">
        <h4>Histórico</h4>
        <div className="row" style={{ marginBottom: 12, flexWrap: 'nowrap' }}>
          <input className="input" placeholder="Registrar ligação, conversa, próximo passo..." value={note} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addNote()} />
          <button className="btn btn-dark btn-sm" onClick={addNote}>Adicionar</button>
        </div>
        {lead.events?.length ? (
          <ul className="timeline">
            {lead.events.map((e) => (
              <li key={e.id}><b className="ev">{(() => { const I = EVENT_ICON[e.type] || Circle; return <I size={14} />; })()} {e.description}</b><div className="tiny muted">{dateTime(e.createdAt)}{e.User ? ` · ${e.User.name}` : ''}</div></li>
            ))}
          </ul>
        ) : <p className="small muted">Nada por aqui ainda.</p>}
      </div>

      <div className="lead-section"><button className="btn btn-danger btn-sm" onClick={remove}>Excluir do funil</button></div>

      {mail && (
        <Modal title={`E-mail para ${lead.name}`} onClose={() => setMail(null)} footer={<><button className="btn btn-ghost" onClick={() => setMail(null)}>Cancelar</button><button className="btn btn-primary" onClick={sendMail} disabled={busy === 'mail'}>{busy === 'mail' && <span className="spinner" />}Enviar agora</button></>}>
          <label className="field"><span>Modelo</span>
            <select className="select" value={mail.templateId} onChange={(e) => {
              const t = templates.find((x) => x.id === Number(e.target.value));
                        setMail({ templateId: t.id, subject: renderTemplate(t.subject, lead, extra), body: renderTemplate(t.body, lead, extra) });
            }}>{templates.filter((t) => t.channel === 'email').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
          <label className="field"><span>Para</span><input className="input" value={lead.email} disabled /></label>
          <label className="field"><span>Assunto</span><input className="input" value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} /></label>
          <label className="field"><span>Mensagem</span><textarea className="textarea" style={{ minHeight: 220 }} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} /></label>
          <p className="tiny muted">Sua assinatura, a identificação da empresa e o link de descadastro são adicionados automaticamente.</p>
        </Modal>
      )}
    </Modal>
  );
}
