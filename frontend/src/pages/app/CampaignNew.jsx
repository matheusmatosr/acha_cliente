import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { STATUSES } from '../../lib/format';
import { Rocket } from 'lucide-react';

const STEPS = ['1. Quem recebe', '2. Mensagem', '3. Ritmo de envio'];

export default function CampaignNew() {
  const { account } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const ids = params.get('ids');
  const [step, setStep] = useState(0);
  const [niches, setNiches] = useState([]);
  const [searches, setSearches] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [settings, setSettings] = useState(null);
  const [preview, setPreview] = useState(null);
  const [rendered, setRendered] = useState(null);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ status: ['novo'], niche: '', searchId: '', noWebsite: false, skipContacted: true, ids: ids || '' });
  const [c, setC] = useState({ name: '', templateId: '', followupTemplateId: '', followupDays: 3, intervalMin: 2, dailyLimit: Math.min(100, account.limits.emailDaily), businessHoursOnly: true });

  useEffect(() => {
    api('/search/niches').then((r) => setNiches(r.niches)).catch(() => {});
    api('/search/searches').then(setSearches).catch(() => {});
    api('/settings').then(setSettings).catch(() => {});
    api('/templates?channel=email').then((r) => {
      setTemplates(r.templates);
      setC((x) => ({ ...x, templateId: r.templates[0]?.id || '', followupTemplateId: r.templates.find((t) => /follow/i.test(t.name))?.id || '' }));
    });
  }, []);

  const filters = () => (f.ids ? { ids: f.ids, skipContacted: f.skipContacted } : {
    status: f.status.join(','), niche: f.niche || undefined, searchId: f.searchId || undefined, noWebsite: f.noWebsite, skipContacted: f.skipContacted,
  });

  useEffect(() => {
    const t = setTimeout(() => api('/campaigns/preview', { method: 'POST', body: { filters: filters() } }).then(setPreview).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [f]); // eslint-disable-line

  useEffect(() => {
    if (!c.templateId) return;
    api('/campaigns/render', { method: 'POST', body: { templateId: c.templateId, leadId: preview?.sample?.[0]?.id } }).then(setRendered).catch(() => {});
  }, [c.templateId, preview?.sample?.[0]?.id]);

  const create = async (start) => {
    if (!c.name.trim()) { setStep(2); return toast('Dê um nome para a campanha.', 'error'); }
    setBusy(true);
    try {
      const r = await api('/campaigns', {
        method: 'POST',
        body: {
          name: c.name, templateId: Number(c.templateId), followupTemplateId: c.followupTemplateId ? Number(c.followupTemplateId) : null, followupDays: c.followupDays,
          intervalSeconds: Math.round(c.intervalMin * 60), dailyLimit: c.dailyLimit, businessHoursOnly: c.businessHoursOnly, filters: filters(), start,
        },
      });
      toast(start ? 'Campanha criada e já está enviando.' : 'Campanha salva como rascunho.');
      navigate(`/app/campanhas/${r.id}`);
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  const noSmtp = settings && !(settings.smtpHost && settings.hasSmtpPass);
  const perDay = Math.min(c.dailyLimit, Math.floor((c.businessHoursOnly ? 600 : 1440) / Math.max(c.intervalMin, 0.5)));

  return (
    <>
      <div className="page-head"><div><h1>Nova campanha</h1><p>O sistema envia um e-mail por vez, no ritmo que você escolher.</p></div><Link className="btn btn-ghost" to="/app/campanhas">Cancelar</Link></div>
      {noSmtp && <div className="alert alert-warn">Você ainda não conectou seu e-mail. Dá para criar a campanha, mas ela só envia depois que você configurar em <Link to="/app/config">Configurações</Link>.</div>}
      <div className="wizard-steps">{STEPS.map((s, i) => <span key={s} className={i === step ? 'on' : i < step ? 'done' : ''}>{s}</span>)}</div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          {step === 0 && (
            <>
              <h3>Quem vai receber</h3>
              {f.ids ? (
                <div className="alert alert-info">Usando os {f.ids.split(',').length} leads que você selecionou. <a href="#todos" onClick={(e) => { e.preventDefault(); setF({ ...f, ids: '' }); }}>Usar filtros</a></div>
              ) : (
                <>
                  <div className="field"><span>Etapas do funil</span>
                    <div className="row" style={{ gap: 6 }}>{STATUSES.map((s) => (
                      <button key={s.key} type="button" className={`chip ${f.status.includes(s.key) ? 'on' : ''}`} onClick={() => setF({ ...f, status: f.status.includes(s.key) ? f.status.filter((x) => x !== s.key) : [...f.status, s.key] })}>{s.label}</button>
                    ))}</div>
                  </div>
                  <label className="field"><span>Segmento</span><select className="select" value={f.niche} onChange={(e) => setF({ ...f, niche: e.target.value })}><option value="">Todos</option>{niches.map((n) => <option key={n.key} value={n.key}>{n.label}</option>)}</select></label>
                  <label className="field"><span>De uma busca</span><select className="select" value={f.searchId} onChange={(e) => setF({ ...f, searchId: e.target.value })}><option value="">Todas</option>{searches.map((s) => <option key={s.id} value={s.id}>{s.name || s.nicheLabel} · {(s.label || '').split(',')[0]}</option>)}</select></label>
                  <label className="check mb"><input type="checkbox" checked={f.noWebsite} onChange={(e) => setF({ ...f, noWebsite: e.target.checked })} />Só quem não tem site próprio</label>
                </>
              )}
              <label className="check"><input type="checkbox" checked={f.skipContacted} onChange={(e) => setF({ ...f, skipContacted: e.target.checked })} />Pular quem já recebeu e-mail de outra campanha</label>
              <div className="row mt"><span className="spacer" /><button className="btn btn-primary" disabled={!preview?.count} onClick={() => setStep(1)}>Continuar</button></div>
            </>
          )}
          {step === 1 && (
            <>
              <h3>Mensagem</h3>
              {!templates.length && <div className="alert alert-warn">Crie um modelo de e-mail em <Link to="/app/modelos">Modelos</Link>.</div>}
              <label className="field"><span>Modelo do primeiro e-mail</span><select className="select" value={c.templateId} onChange={(e) => setC({ ...c, templateId: e.target.value })}>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
              <label className="field"><span>Follow-up automático (opcional)</span><select className="select" value={c.followupTemplateId} onChange={(e) => setC({ ...c, followupTemplateId: e.target.value })}><option value="">Sem follow-up</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
                <small>Enviado só para quem continuar em "Contatado" (não respondeu).</small></label>
              {c.followupTemplateId && <label className="field"><span>Enviar o follow-up depois de</span><select className="select" value={c.followupDays} onChange={(e) => setC({ ...c, followupDays: Number(e.target.value) })}>{[2, 3, 4, 5, 7, 10, 14].map((d) => <option key={d} value={d}>{d} dias</option>)}</select></label>}
              <div className="row mt"><button className="btn btn-ghost" onClick={() => setStep(0)}>Voltar</button><span className="spacer" /><button className="btn btn-primary" disabled={!c.templateId} onClick={() => setStep(2)}>Continuar</button></div>
            </>
          )}
          {step === 2 && (
            <>
              <h3>Ritmo de envio</h3>
              <label className="field"><span>Nome da campanha</span><input className="input" placeholder="ex.: Pet shops · Centro · março" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></label>
              <div className="grid-2">
                <label className="field"><span>1 e-mail a cada</span><select className="select" value={c.intervalMin} onChange={(e) => setC({ ...c, intervalMin: Number(e.target.value) })}>{[0.5, 1, 2, 3, 5, 10, 15].map((m) => <option key={m} value={m}>{m < 1 ? '30 segundos' : `${m} minuto${m > 1 ? 's' : ''}`}</option>)}</select></label>
                <label className="field"><span>Máximo por dia</span><input className="input" type="number" min="1" max={account.limits.emailDaily} value={c.dailyLimit} onChange={(e) => setC({ ...c, dailyLimit: Number(e.target.value) })} /><small>Seu plano permite até {account.limits.emailDaily}/dia.</small></label>
              </div>
              <label className="check mb"><input type="checkbox" checked={c.businessHoursOnly} onChange={(e) => setC({ ...c, businessHoursOnly: e.target.checked })} />Enviar só em horário comercial (seg a sex, 8h às 18h)</label>
              <div className="alert alert-info">Ritmo estimado: até <b>{perDay}</b> e-mails por dia. Ritmo mais lento entrega melhor e evita cair no spam.</div>
              <div className="row mt">
                <button className="btn btn-ghost" onClick={() => setStep(1)}>Voltar</button><span className="spacer" />
                <button className="btn btn-light" onClick={() => create(false)} disabled={busy}>Salvar rascunho</button>
                <button className="btn btn-primary" onClick={() => create(true)} disabled={busy}>{busy && <span className="spinner" />}<Rocket size={15} /> Criar e começar</button>
              </div>
            </>
          )}
        </div>

        <div>
          <div className="card mb">
            <div className="card-title">Destinatários <span className="badge badge-brand">{preview?.count ?? '…'}</span></div>
            {preview?.count === 0 && <p className="small muted">Nenhuma empresa com e-mail válido nesses filtros. Na tela de busca, selecione empresas e use "Procurar e-mails".</p>}
            {preview?.sample?.map((s) => <div key={s.id} className="small" style={{ padding: '4px 0', borderBottom: '1px solid var(--line-soft)' }}><b>{s.name}</b> <span className="muted">· {s.email}</span></div>)}
            {preview?.count > 5 && <div className="tiny muted mt">e mais {preview.count - 5}...</div>}
          </div>
          {rendered && (
            <div className="email-preview">
              <div className="tiny muted">Prévia{preview?.sample?.[0] ? ` para ${preview.sample[0].name}` : ''}</div>
              <div className="subj">{rendered.subject}</div>
              <div dangerouslySetInnerHTML={{ __html: rendered.html }} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
