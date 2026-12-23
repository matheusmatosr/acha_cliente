import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { dateTime, km } from '../../lib/format';
import { Trash2 } from 'lucide-react';

export default function Searches() {
  const { account, setUsage } = useAuth();
  const toast = useToast();
  const [list, setList] = useState(null);
  const [running, setRunning] = useState(null);
  const load = () => api('/search/searches').then(setList).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, []); // eslint-disable-line

  const patch = async (s, body) => {
    try { const u = await api(`/search/searches/${s.id}`, { method: 'PATCH', body }); setList((l) => l.map((x) => (x.id === u.id ? u : x))); } catch (e) { toast(e.message, 'error'); }
  };
  const rerun = async (s) => {
    setRunning(s.id);
    try {
      const r = await api(`/search/searches/${s.id}/run`, { method: 'POST' });
      setUsage(r.usage);
      toast(`${r.leads.length} empresas · ${r.newCount} novas no funil.`);
      load();
    } catch (e) { toast(e.message, 'error'); } finally { setRunning(null); }
  };
  const remove = async (s) => {
    if (!confirm('Excluir esta busca? As empresas continuam no funil.')) return;
    await api(`/search/searches/${s.id}`, { method: 'DELETE' });
    setList((l) => l.filter((x) => x.id !== s.id));
  };

  const auto = account.limits.scheduled;
  if (!list) return <div className="page-loading"><span className="spinner" /></div>;
  const saved = list.filter((s) => s.saved);
  const history = list.filter((s) => !s.saved);

  const Row = ({ s }) => (
    <tr>
      <td><b className="strong">{s.name || s.nicheLabel}</b><div className="tiny muted">{s.nicheLabel} · {km(s.radiusKm)} · {(s.label || '').split(',').slice(0, 2).join(',')}</div></td>
      <td className="small">{s.resultsCount} empresas<div className="tiny muted">{s.newCount} novas na última</div></td>
      <td className="small muted">{dateTime(s.lastRunAt || s.createdAt)}</td>
      <td>
        <select className="select" style={{ width: 'auto' }} value={s.auto} onChange={(e) => patch(s, { auto: e.target.value })} disabled={auto === 'none'}>
          <option value="none">Sem agendamento</option><option value="weekly">Toda semana</option>{auto === 'daily' && <option value="daily">Todo dia</option>}
        </select>
      </td>
      <td style={{ whiteSpace: 'nowrap' }}>
        <Link className="btn btn-ghost btn-sm" to={`/app/buscar?busca=${s.id}`}>Ver</Link>
        <button className="btn btn-light btn-sm" onClick={() => rerun(s)} disabled={running === s.id}>{running === s.id && <span className="spinner" />}Rodar de novo</button>
        {!s.saved && <button className="btn btn-ghost btn-sm" onClick={() => patch(s, { saved: true, name: s.nicheLabel })}>Salvar</button>}
        <button className="icon-btn" onClick={() => remove(s)} title="Excluir"><Trash2 size={16} /></button>
      </td>
    </tr>
  );

  return (
    <>
      <div className="page-head">
        <div><h1>Buscas salvas</h1><p>Repita uma busca quando quiser ou agende para ver só as empresas que apareceram desde a última vez.</p></div>
        <Link className="btn btn-primary" to="/app/buscar">Nova busca</Link>
      </div>
      {auto === 'none' && <div className="alert alert-info"><b>Buscas agendadas</b> rodam sozinhas toda semana (plano Profissional) ou todo dia (plano Equipe). Cada execução conta na cota do mês. <Link to="/app/plano">Ver planos</Link></div>}
      <div className="card mb">
        <div className="card-title">Salvas ({saved.length})</div>
        {saved.length ? <div className="table-wrap"><table className="table"><thead><tr><th>Busca</th><th>Resultado</th><th>Última execução</th><th>Agendamento</th><th /></tr></thead><tbody>{saved.map((s) => <Row key={s.id} s={s} />)}</tbody></table></div>
          : <p className="small muted">Salve uma busca na tela Nova busca para acompanhá-la aqui.</p>}
      </div>
      <div className="card">
        <div className="card-title">Histórico ({history.length})</div>
        {history.length ? <div className="table-wrap"><table className="table"><thead><tr><th>Busca</th><th>Resultado</th><th>Quando</th><th>Agendamento</th><th /></tr></thead><tbody>{history.map((s) => <Row key={s.id} s={s} />)}</tbody></table></div>
          : <p className="small muted">Nenhuma busca feita ainda.</p>}
      </div>
    </>
  );
}
