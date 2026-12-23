import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PauseCircle, CheckCircle2, MapPin, Phone, Globe, Map as MapIcon, Target, Star, SkipForward, Trash2, FileText,
  RotateCcw, MessageCircle, Send, Coffee, Keyboard, ChevronRight,
} from 'lucide-react';
import LeadDrawer from '../../components/LeadDrawer';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { km, renderTemplate, waLink } from '../../lib/format';

const CALM_AFTER = 60;
const scoreClass = (s) => (s >= 60 ? 'hi' : s >= 35 ? 'mid' : 'lo');

// Uma empresa por vez, com a mensagem pronta no WhatsApp do usuário.
export default function WhatsappQueue() {
  const { user } = useAuth();
  const toast = useToast();
  const [queue, setQueue] = useState(null);
  const [info, setInfo] = useState({ today: 0, limit: null });
  const [sender, setSender] = useState({});
  const [index, setIndex] = useState(0);
  const [templates, setTemplates] = useState([]);
  const [templateId, setTemplateId] = useState('');
  const [text, setText] = useState('');
  const [niche, setNiche] = useState('');
  const [niches, setNiches] = useState([]);
  const [openLead, setOpenLead] = useState(null);
  const [sentNow, setSentNow] = useState(0);

  const load = async () => {
    const r = await api(`/leads/whatsapp-queue${niche ? `?niche=${niche}` : ''}`);
    setQueue(r.rows);
    setInfo({ today: r.today, limit: r.limit });
    setIndex(0);
  };
  useEffect(() => {
    api('/templates?channel=whatsapp').then((r) => { setTemplates(r.templates); if (r.templates[0]) setTemplateId(r.templates[0].id); });
    api('/search/niches').then((r) => setNiches(r.niches)).catch(() => {});
    api('/settings').then((s) => setSender({ senderName: s.senderName, offer: s.offerDescription })).catch(() => {});
  }, []);
  useEffect(() => { load().catch((e) => toast(e.message, 'error')); }, [niche]); // eslint-disable-line

  const lead = queue?.[index];
  const template = useMemo(() => templates.find((t) => t.id === Number(templateId)), [templates, templateId]);
  const rendered = useMemo(() => (lead && template ? renderTemplate(template.body, lead, { userName: user.name, ...sender }) : ''), [lead, template, user.name, sender]);
  useEffect(() => { setText(rendered); }, [rendered]);
  const link = lead ? waLink(lead, text) : null;

  const next = () => setIndex((i) => i + 1);

  const send = useCallback(async () => {
    if (!link || !text.trim()) return;
    window.open(link, '_blank', 'noopener');
    try {
      const r = await api(`/leads/${lead.id}/whatsapp`, { method: 'POST' });
      setInfo((i) => ({ ...i, today: r.today }));
      setSentNow((n) => n + 1);
      if (!info.limit && r.today === CALM_AFTER) toast(`${r.today} conversas abertas hoje. Faça pausas: muitas mensagens seguidas podem levar a bloqueio do número.`, 'error');
      next();
    } catch (e) { toast(e.message, 'error'); }
  }, [link, text, lead, info.limit]); // eslint-disable-line

  const discard = async () => {
    try {
      await api(`/leads/${lead.id}`, { method: 'PATCH', body: { status: 'perdido' } });
      setQueue((q) => q.filter((l) => l.id !== lead.id));
      toast('Empresa descartada e movida para "Perdido".');
    } catch (e) { toast(e.message, 'error'); }
  };

  // Atalhos: Ctrl+Enter abre o WhatsApp, seta para a direita pula.
  useEffect(() => {
    const onKey = (e) => {
      if (openLead) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); send(); }
      if (e.key === 'ArrowRight' && !['TEXTAREA', 'INPUT', 'SELECT'].includes(document.activeElement?.tagName)) next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [send, openLead]);

  if (!queue) return <div className="page-loading"><span className="spinner" /></div>;
  const limitHit = info.limit && info.today >= info.limit;
  const upcoming = queue.slice(index + 1, index + 7);
  const todayPct = info.limit ? Math.min(100, (info.today / info.limit) * 100) : Math.min(100, (info.today / CALM_AFTER) * 100);

  return (
    <>
      <div className="page-head">
        <div><h1>Fila do WhatsApp</h1><p>Empresas novas com telefone, uma por vez. Revise o texto e envie do seu próprio WhatsApp.</p></div>
        <select className="select" style={{ width: 'auto' }} value={niche} onChange={(e) => setNiche(e.target.value)}>
          <option value="">Todos os segmentos</option>{niches.map((n) => <option key={n.key} value={n.key}>{n.label}</option>)}
        </select>
      </div>

      <div className="wq">
        <div className="wq-main">
          {limitHit ? (
            <div className="card empty"><div className="empty-icon"><PauseCircle size={40} strokeWidth={1.6} /></div><h3>Limite do dia atingido</h3><p>Você abriu {info.today} conversas hoje. A fila volta amanhã, ou <Link to="/app/plano">veja os planos</Link> sem limite diário.</p></div>
          ) : !lead ? (
            <div className="card empty"><div className="empty-icon"><CheckCircle2 size={40} strokeWidth={1.6} /></div><h3>Fila vazia</h3><p>Todas as empresas novas com telefone já foram contatadas. Faça uma nova busca para encher a fila.</p><Link className="btn btn-primary" to="/app/buscar">Nova busca</Link></div>
          ) : (
            <div className="wq-card">
              <div className="wq-top">
                <span>Empresa <b>{index + 1}</b> de {queue.length}</span>
                <div className="wq-progress"><i style={{ width: `${(index / queue.length) * 100}%` }} /></div>
              </div>

              <div className="wq-lead">
                <div className="wq-avatar">{lead.name?.[0]?.toUpperCase()}</div>
                <div className="wq-title">
                  <h2>{lead.name}</h2>
                  <div className="wq-sub">{[lead.category, km(lead.distanceKm) && `${km(lead.distanceKm)} do centro`].filter(Boolean).join(' · ')}</div>
                  <div className="row" style={{ gap: 6, marginTop: 8 }}>
                    <span className={`wq-score ${scoreClass(lead.score || 0)}`} title="Prioridade calculada pelo que você vende">Prioridade {lead.score || 0}</span>
                    {lead.rating && <span className="badge"><Star size={12} fill="currentColor" /> {String(lead.rating).replace('.', ',')}{lead.reviews ? ` (${lead.reviews})` : ''}</span>}
                    {!lead.hasWebsite && <span className="badge badge-warn">Sem site</span>}
                  </div>
                </div>
              </div>

              <div className="wq-facts">
                {(lead.address || lead.city) && <div><MapPin size={16} /><span>{lead.address || lead.city}</span></div>}
                {lead.phone && <div><Phone size={16} /><span>{lead.phone}</span></div>}
                <div><Globe size={16} />{lead.website ? <a href={lead.website} target="_blank" rel="noreferrer">{lead.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a> : <span className="muted">Sem site próprio</span>}</div>
                {lead.mapsUrl && <div><MapIcon size={16} /><a href={lead.mapsUrl} target="_blank" rel="noreferrer">Ver no Google Maps</a></div>}
              </div>

              {lead.reason && <div className="wq-reason"><Target size={18} /><div><b>Por que abordar</b>{lead.reason}</div></div>}

              <div className="wq-chat">
                <div className="wq-chat-head">
                  <div className="wq-chat-av">{lead.name?.[0]?.toUpperCase()}</div>
                  <div><b>{lead.name}</b><small>{lead.phone || 'sem telefone'}</small></div>
                  {templates.length > 1 && (
                    <select className="wq-tpl" value={templateId} onChange={(e) => setTemplateId(e.target.value)} title="Modelo de mensagem">
                      {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  )}
                </div>
                <div className="wq-chat-body">
                  {!templates.length && <div className="alert alert-warn">Crie um modelo de WhatsApp em <Link to="/app/modelos">Modelos</Link>.</div>}
                  <textarea className="wq-bubble" value={text} onChange={(e) => setText(e.target.value)} rows={Math.min(10, Math.max(4, text.split('\n').length + 2))} />
                  <div className="wq-chat-meta">
                    <span>{text.length} caracteres</span>
                    {text !== rendered && <button className="link-btn" onClick={() => setText(rendered)}><RotateCcw size={13} /> Restaurar modelo</button>}
                  </div>
                </div>
              </div>

              <div className="wq-actions">
                <button className="btn btn-wa btn-lg wq-send" onClick={send} disabled={!text.trim() || !link} title="Ctrl + Enter">
                  <MessageCircle size={19} /> Abrir no WhatsApp
                </button>
                <button className="btn btn-light btn-lg" onClick={next} title="Seta para a direita"><SkipForward size={17} /> Pular</button>
              </div>
              <div className="wq-secondary">
                <button className="link-btn" onClick={() => setOpenLead(lead.id)}><FileText size={14} /> Ver ficha completa</button>
                <button className="link-btn danger" onClick={discard}><Trash2 size={14} /> Descartar empresa</button>
              </div>
              {!link && <div className="alert alert-warn mt" style={{ marginBottom: 0 }}>O telefone desta empresa não parece um celular válido para WhatsApp. Pule ou descarte.</div>}
            </div>
          )}
        </div>

        <aside className="wq-side">
          <div className="card wq-today">
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="label">Conversas hoje</span><Send size={16} /></div>
            <div className="value">{info.today}<small>{info.limit ? ` de ${info.limit}` : ''}</small></div>
            <div className="usage-bar"><i style={{ width: `${todayPct}%`, background: todayPct >= 90 ? 'var(--warn)' : undefined }} /></div>
            <p className="tiny muted" style={{ margin: 0 }}>{info.limit ? `Seu plano permite ${info.limit} por dia.` : 'Sem limite no seu plano.'} {sentNow > 0 && `${sentNow} nesta sessão.`}</p>
          </div>

          <div className="card wq-next">
            <div className="card-title" style={{ marginBottom: 6 }}>Próximos na fila <span className="badge">{Math.max(0, queue.length - index - 1)}</span></div>
            {upcoming.length ? upcoming.map((l, j) => (
              <button key={l.id} className="wq-next-item" onClick={() => setIndex(index + 1 + j)}>
                <span className="wq-next-av">{l.name?.[0]?.toUpperCase()}</span>
                <span className="wq-next-info"><b>{l.name}</b><small>{[km(l.distanceKm), l.hasWebsite ? null : 'sem site'].filter(Boolean).join(' · ')}</small></span>
                <span className={`wq-score sm ${scoreClass(l.score || 0)}`}>{l.score || 0}</span>
                <ChevronRight size={15} className="muted" />
              </button>
            )) : <p className="small muted" style={{ margin: 0 }}>Nenhuma outra empresa na fila.</p>}
          </div>

          <div className="card wq-tips">
            <div className="wq-tip"><Coffee size={16} /><span>Faça pausas a cada 20 ou 30 conversas. Ritmo de gente evita bloqueio do número.</span></div>
            <div className="wq-tip kb"><Keyboard size={16} /><span><kbd>Ctrl</kbd> + <kbd>Enter</kbd> abre o WhatsApp · <kbd>→</kbd> pula</span></div>
          </div>
        </aside>
      </div>

      {openLead && <LeadDrawer leadId={openLead} onClose={() => setOpenLead(null)} onChange={(u) => setQueue((q) => q.map((l) => (l.id === u.id ? { ...l, ...u } : l)))} />}
    </>
  );
}
