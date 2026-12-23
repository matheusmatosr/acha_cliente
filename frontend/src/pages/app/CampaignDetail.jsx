import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { dateTime } from '../../lib/format';
import { CAMPAIGN_STATUS, CampaignProgress } from './Campaigns';
import { Play, Pause, RotateCcw } from 'lucide-react';

const R_STATUS = { pendente: ['Na fila', ''], enviado: ['Enviado', 'badge-ok'], falhou: ['Falhou', 'badge-err'], ignorado: ['Ignorado', ''] };

export default function CampaignDetail() {
  const { id } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const [c, setC] = useState(null);
  const [tab, setTab] = useState('');
  const load = () => api(`/campaigns/${id}`).then(setC).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [id]); // eslint-disable-line

  const act = async (body, msg) => { try { await api(`/campaigns/${id}`, { method: 'PATCH', body }); toast(msg); load(); } catch (e) { toast(e.message, 'error'); } };
  const retry = async () => { const r = await api(`/campaigns/${id}/retry`, { method: 'POST' }); toast(`${r.count} e-mail(s) voltaram para a fila.`); load(); };
  const remove = async () => { if (!confirm('Excluir a campanha e o histórico de envios?')) return; await api(`/campaigns/${id}`, { method: 'DELETE' }); navigate('/app/campanhas'); };

  if (!c) return <div className="page-loading"><span className="spinner" /></div>;
  const [label, cls] = CAMPAIGN_STATUS[c.status] || [c.status, ''];
  const rows = c.recipients.filter((r) => !tab || r.status === tab);

  return (
    <>
      <div className="page-head">
        <div>
          <Link className="small" to="/app/campanhas">← Campanhas</Link>
          <h1 className="row" style={{ gap: 10 }}>{c.name} <span className={`badge ${cls}`}>{label}</span></h1>
          <p>Modelo "{c.template?.name}"{c.followupTemplate ? ` · follow-up "${c.followupTemplate.name}" após ${c.followupDays} dias` : ''} · 1 a cada {Math.round(c.intervalSeconds / 6) / 10} min · até {c.dailyLimit}/dia{c.businessHoursOnly ? ' · horário comercial' : ''}</p>
        </div>
        <div className="row">
          {(c.status === 'rascunho' || c.status === 'pausada') && <button className="btn btn-primary" onClick={() => act({ status: 'ativa' }, 'Campanha ativada.')}><Play size={15} /> {c.status === 'rascunho' ? 'Começar envio' : 'Retomar'}</button>}
          {c.status === 'ativa' && <button className="btn btn-light" onClick={() => act({ status: 'pausada' }, 'Campanha pausada.')}><Pause size={15} /> Pausar</button>}
          {c.stats.falhou > 0 && <button className="btn btn-light" onClick={retry}><RotateCcw size={15} /> Reenviar falhas</button>}
          <button className="btn btn-danger" onClick={remove}>Excluir</button>
        </div>
      </div>
      {c.lastError && <div className="alert alert-err">{c.lastError} {/SMTP|e-mail/i.test(c.lastError) && <Link to="/app/config">Abrir configurações</Link>}</div>}
      <div className="stats">
        <div className="stat"><div className="label">Enviados</div><div className="value">{c.stats.enviado}</div></div>
        <div className="stat"><div className="label">Na fila</div><div className="value">{c.stats.pendente}</div><div className="sub">inclui follow-ups agendados</div></div>
        <div className="stat"><div className="label">Falharam</div><div className="value">{c.stats.falhou}</div></div>
        <div className="stat"><div className="label">Ignorados</div><div className="value">{c.stats.ignorado}</div><div className="sub">descadastro, e-mail inválido ou já avançou no funil</div></div>
      </div>
      <div className="card mb"><CampaignProgress stats={c.stats} />{c.lastSentAt && <div className="tiny muted mt">Último envio: {dateTime(c.lastSentAt)}</div>}</div>
      <div className="toolbar">
        {[['', 'Todos'], ['enviado', 'Enviados'], ['pendente', 'Na fila'], ['falhou', 'Falharam'], ['ignorado', 'Ignorados']].map(([k, l]) => <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Empresa</th><th>E-mail</th><th>Etapa</th><th>Status</th><th>Quando</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const [rl, rc] = R_STATUS[r.status];
              return (
                <tr key={r.id}>
                  <td><b className="strong">{r.Lead?.name || '—'}</b><div className="tiny muted">{r.Lead?.city}</div></td>
                  <td className="small">{r.email}</td>
                  <td className="small">{r.step === 2 ? 'Follow-up' : 'Primeiro'}</td>
                  <td><span className={`badge ${rc}`}>{rl}</span>{r.error && <div className="tiny muted" style={{ maxWidth: 280 }}>{r.error}</div>}</td>
                  <td className="small muted">{r.sentAt ? dateTime(r.sentAt) : r.status === 'pendente' && new Date(r.scheduledFor) > new Date() ? `agendado ${dateTime(r.scheduledFor)}` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
