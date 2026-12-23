import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { dateTime } from '../../lib/format';
import { Play, Mail } from 'lucide-react';

export const CAMPAIGN_STATUS = { rascunho: ['Rascunho', ''], ativa: ['Enviando', 'badge-ok'], pausada: ['Pausada', 'badge-warn'], concluida: ['Concluída', 'badge-info'] };

export function CampaignProgress({ stats }) {
  const total = stats.enviado + stats.pendente + stats.falhou + stats.ignorado || 1;
  return (
    <>
      <div className="progress">
        <i style={{ width: `${(stats.enviado / total) * 100}%`, background: 'var(--ok)' }} />
        <i style={{ width: `${(stats.falhou / total) * 100}%`, background: 'var(--err)' }} />
        <i style={{ width: `${(stats.ignorado / total) * 100}%`, background: '#cbd5e1' }} />
      </div>
      <div className="tiny muted" style={{ marginTop: 6 }}>{stats.enviado} enviados · {stats.pendente} na fila · {stats.falhou} falharam · {stats.ignorado} ignorados</div>
    </>
  );
}

export default function Campaigns() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => api('/campaigns').then(setData).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, []); // eslint-disable-line

  const processNow = async () => {
    setBusy(true);
    try {
      const r = await api('/campaigns/process', { method: 'POST' });
      const sent = r.reduce((a, x) => a + (x.sent || 0), 0);
      const why = r.find((x) => x.skipped)?.skipped;
      toast(sent ? `${sent} e-mail(s) enviado(s).` : why ? `Nada enviado agora: ${why}.` : 'Nenhuma campanha ativa com e-mails na fila.');
      load();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  if (!data) return <div className="page-loading"><span className="spinner" /></div>;
  const list = data.campaigns.filter((c) => c.name !== 'E-mails avulsos');

  return (
    <>
      <div className="page-head">
        <div><h1>Campanhas de e-mail</h1><p>Hoje: {data.sentToday} de {data.dailyLimit} e-mails do seu plano. O envio roda sozinho a cada minuto.</p></div>
        <div className="row">
          <button className="btn btn-light" onClick={processNow} disabled={busy}>{busy && <span className="spinner" />}<Play size={15} /> Enviar próximos agora</button>
          <Link className="btn btn-primary" to="/app/campanhas/nova">+ Nova campanha</Link>
        </div>
      </div>
      {!list.length ? (
        <div className="card empty"><div className="empty-icon"><Mail size={40} strokeWidth={1.6} /></div><h3>Nenhuma campanha ainda</h3><p>Escolha o modelo, filtre as empresas com e-mail e defina o ritmo. Os envios saem sozinhos, a cada minuto.</p><Link className="btn btn-primary" to="/app/campanhas/nova">Criar campanha</Link></div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {list.map((c) => {
            const [label, cls] = CAMPAIGN_STATUS[c.status] || [c.status, ''];
            return (
              <Link key={c.id} to={`/app/campanhas/${c.id}`} className="card camp-card" style={{ textDecoration: 'none', color: 'inherit' }}>
                <div>
                  <div className="row" style={{ gap: 8 }}><b className="strong" style={{ fontSize: 16 }}>{c.name}</b><span className={`badge ${cls}`}>{label}</span></div>
                  <div className="tiny muted" style={{ margin: '4px 0 10px' }}>Modelo: {c.template?.name} · 1 a cada {Math.round(c.intervalSeconds / 60 * 10) / 10} min · até {c.dailyLimit}/dia{c.businessHoursOnly ? ' · horário comercial' : ''} · criada {dateTime(c.createdAt)}</div>
                  <CampaignProgress stats={c.stats} />
                  {c.lastError && <div className="alert alert-err mt" style={{ marginBottom: 0 }}>{c.lastError}</div>}
                </div>
                <span className="muted">›</span>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
