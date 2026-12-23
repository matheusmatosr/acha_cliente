import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../../components/Modal';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { renderTemplate } from '../../lib/format';
import { Trash2, Plus } from 'lucide-react';

const SAMPLE = { name: 'Quatro Patas Pet Center', city: 'Campinas', district: 'Centro', category: 'Pet shop', address: 'Rua das Acácias, 210', phone: '(19) 3200-0000', rating: 4.0, reviews: 37, reason: 'Usa só rede social como site. E-mail público disponível.' };

export default function Templates() {
  const { user } = useAuth();
  const toast = useToast();
  const [list, setList] = useState([]);
  const [vars, setVars] = useState([]);
  const [edit, setEdit] = useState(null);
  const [ai, setAi] = useState({ enabled: false, allowed: false });
  const [brief, setBrief] = useState(null);
  const [writing, setWriting] = useState(false);
  const [sender, setSender] = useState({});
  const bodyRef = useRef(null);
  const load = () => api('/templates').then((r) => { setList(r.templates); setVars(r.variables); setAi(r.ai || {}); });
  useEffect(() => {
    load();
    api('/settings').then((s) => setSender({ senderName: s.senderName, offer: s.offerDescription })).catch(() => {});
  }, []);
  const extra = { userName: user.name, ...sender };

  // Pede um rascunho à IA e abre no editor para revisar.
  const write = async () => {
    setWriting(true);
    try {
      const draft = await api('/templates/ai', { method: 'POST', body: brief });
      setBrief(null);
      setEdit(draft);
      toast('Rascunho pronto. Revise antes de salvar.');
    } catch (e) { toast(e.message, 'error'); } finally { setWriting(false); }
  };

  const insertVar = (v) => {
    const el = bodyRef.current;
    const pos = el?.selectionStart ?? edit.body.length;
    const body = `${edit.body.slice(0, pos)}{${v}}${edit.body.slice(pos)}`;
    setEdit({ ...edit, body });
    setTimeout(() => { el?.focus(); el?.setSelectionRange(pos + v.length + 2, pos + v.length + 2); });
  };

  const save = async () => {
    try {
      if (edit.id) await api(`/templates/${edit.id}`, { method: 'PUT', body: edit });
      else await api('/templates', { method: 'POST', body: edit });
      toast('Modelo salvo.');
      setEdit(null);
      load();
    } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async (t) => {
    if (!confirm(`Excluir o modelo "${t.name}"?`)) return;
    try { await api(`/templates/${t.id}`, { method: 'DELETE' }); load(); } catch (e) { toast(e.message, 'error'); }
  };

  const Group = ({ channel, title }) => (
    <div className="card mb">
      <div className="card-title">{title}<button className="btn btn-light btn-sm" onClick={() => setEdit({ channel, name: '', subject: '', body: '' })}><Plus size={15} /> Novo</button></div>
      {list.filter((t) => t.channel === channel).map((t) => (
        <div key={t.id} className="row" style={{ padding: '12px 0', borderTop: '1px solid var(--line-soft)', alignItems: 'flex-start' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b className="strong">{t.name}</b>
            {t.subject && <div className="small">Assunto: {t.subject}</div>}
            <div className="small muted" style={{ whiteSpace: 'pre-wrap', maxHeight: 60, overflow: 'hidden' }}>{t.body}</div>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => setEdit({ ...t })}>Editar</button>
          <button className="icon-btn" title="Excluir" onClick={() => remove(t)}><Trash2 size={16} /></button>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <div className="page-head">
        <div><h1>Modelos</h1><p>Variáveis como {'{nome}'} e {'{cidade}'} são trocadas pelos dados de cada empresa no envio.</p></div>
        {ai.enabled && <button className="btn btn-primary" onClick={() => setBrief({ channel: 'email', offer: sender.offer || '', audience: '', tone: 'próximo e profissional', followup: false })}>Escrever com IA</button>}
      </div>
      {ai.enabled && !ai.allowed && <div className="alert alert-info">Escrever com IA está nos planos pagos. <Link to="/app/plano">Ver planos</Link></div>}
      <Group channel="email" title="E-mail" />
      <Group channel="whatsapp" title="WhatsApp" />
      {brief && (
        <Modal title="Escrever com IA" onClose={() => setBrief(null)} footer={<><button className="btn btn-ghost" onClick={() => setBrief(null)}>Cancelar</button><button className="btn btn-primary" onClick={write} disabled={writing || !ai.allowed}>{writing && <span className="spinner" />}Gerar rascunho</button></>}>
          <div className="grid-2">
            <label className="field"><span>Canal</span><select className="select" value={brief.channel} onChange={(e) => setBrief({ ...brief, channel: e.target.value })}><option value="email">E-mail</option><option value="whatsapp">WhatsApp</option></select></label>
            <label className="field"><span>Tipo</span><select className="select" value={brief.followup ? '1' : ''} onChange={(e) => setBrief({ ...brief, followup: !!e.target.value })}><option value="">Primeira mensagem</option><option value="1">Lembrete</option></select></label>
          </div>
          <label className="field"><span>O que você vende</span><textarea className="textarea" style={{ minHeight: 80 }} placeholder="ex.: sistema de agendamento online para clínicas, com lembrete por WhatsApp" value={brief.offer} onChange={(e) => setBrief({ ...brief, offer: e.target.value })} /></label>
          <label className="field"><span>Para quem (opcional)</span><input className="input" placeholder="ex.: clínicas odontológicas" value={brief.audience} onChange={(e) => setBrief({ ...brief, audience: e.target.value })} /></label>
          <label className="field"><span>Tom</span><select className="select" value={brief.tone} onChange={(e) => setBrief({ ...brief, tone: e.target.value })}><option>próximo e profissional</option><option>formal</option><option>bem direto</option><option>descontraído</option></select></label>
          <p className="tiny muted">A IA escreve um rascunho com as variáveis de envio. Nada é salvo até você revisar.</p>
        </Modal>
      )}
      {edit && (
        <Modal size="lg" title={edit.id ? 'Editar modelo' : 'Novo modelo'} onClose={() => setEdit(null)} footer={<><button className="btn btn-ghost" onClick={() => setEdit(null)}>Cancelar</button><button className="btn btn-primary" onClick={save}>Salvar</button></>}>
          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div>
              <label className="field"><span>Nome do modelo</span><input className="input" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></label>
              {edit.channel === 'email' && <label className="field"><span>Assunto</span><input className="input" value={edit.subject || ''} onChange={(e) => setEdit({ ...edit, subject: e.target.value })} /></label>}
              <label className="field"><span>Mensagem</span><textarea ref={bodyRef} className="textarea" style={{ minHeight: 240 }} value={edit.body} onChange={(e) => setEdit({ ...edit, body: e.target.value })} /></label>
              <div className="label">Inserir variável</div>
              <div className="var-chips">{vars.map((v) => <button key={v} type="button" onClick={() => insertVar(v)}>{`{${v}}`}</button>)}</div>
            </div>
            <div>
              <div className="label" style={{ marginBottom: 6 }}>Prévia com uma empresa de exemplo</div>
              {edit.channel === 'email' ? (
                <div className="email-preview"><div className="subj">{renderTemplate(edit.subject, SAMPLE, extra)}</div><div className="small" style={{ whiteSpace: 'pre-wrap' }}>{renderTemplate(edit.body, SAMPLE, extra)}</div></div>
              ) : <div className="msg-preview">{renderTemplate(edit.body, SAMPLE, extra)}</div>}
              <p className="tiny muted mt">{'{minha_oferta}'} usa a descrição em Configurações. Assinatura, rodapé e link de descadastro entram sozinhos nos e-mails.</p>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
