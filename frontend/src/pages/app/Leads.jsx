import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LeadDrawer from '../../components/LeadDrawer';
import { StatusBadge } from '../../components/StatusPills';
import { api, download } from '../../lib/api';
import { useToast } from '../../lib/toast';
import { STATUSES, km, money, ago } from '../../lib/format';
import { KanbanSquare } from 'lucide-react';

export default function Leads() {
  const toast = useToast();
  const navigate = useNavigate();
  const [view, setView] = useState(() => localStorage.getItem('acha_leads_view') || 'board');
  const [filters, setFilters] = useState({ q: '', status: '', niche: '', hasEmail: false, noWebsite: false, sort: 'recent' });
  const [data, setData] = useState({ rows: [], total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [openLead, setOpenLead] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [dragId, setDragId] = useState(null);
  const [dropCol, setDropCol] = useState(null);
  const [niches, setNiches] = useState([]);

  useEffect(() => { api('/search/niches').then((r) => setNiches(r.niches)).catch(() => {}); }, []);
  useEffect(() => localStorage.setItem('acha_leads_view', view), [view]);

  const query = () => {
    const p = new URLSearchParams();
    if (filters.q) p.set('q', filters.q);
    if (filters.status && view === 'list') p.set('status', filters.status);
    if (filters.niche) p.set('niche', filters.niche);
    if (filters.hasEmail) p.set('hasEmail', '1');
    if (filters.noWebsite) p.set('noWebsite', '1');
    p.set('sort', filters.sort);
    return p;
  };

  const load = async () => {
    setLoading(true);
    const p = query();
    p.set('pageSize', view === 'board' ? '500' : '50');
    p.set('page', view === 'board' ? '1' : String(page));
    try { setData(await api(`/leads?${p}`)); } catch (e) { toast(e.message, 'error'); } finally { setLoading(false); }
  };

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [filters, view, page]); // eslint-disable-line

  const update = (u) => setData((d) => ({ ...d, rows: d.rows.map((l) => (l.id === u.id ? { ...l, ...u } : l)) }));
  const remove = (id) => setData((d) => ({ ...d, rows: d.rows.filter((l) => l.id !== id), total: d.total - 1 }));

  const moveTo = async (id, status) => {
    const lead = data.rows.find((l) => l.id === id);
    if (!lead || lead.status === status) return;
    update({ id, status });
    try { await api(`/leads/${id}`, { method: 'PATCH', body: { status } }); } catch (e) { update({ id, status: lead.status }); toast(e.message, 'error'); }
  };

  const bulk = async (action, status) => {
    const ids = [...selected];
    if (action === 'delete' && !confirm(`Excluir ${ids.length} lead(s)?`)) return;
    try {
      await api('/leads/bulk', { method: 'POST', body: { ids, action, status } });
      setSelected(new Set());
      load();
      toast(action === 'delete' ? 'Leads excluídos.' : 'Etapa atualizada.');
    } catch (e) { toast(e.message, 'error'); }
  };

  const toggle = (id) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const set = (k, v) => { setFilters({ ...filters, [k]: v }); setPage(1); };

  return (
    <>
      <div className="page-head">
        <div><h1>Funil</h1><p>{data.total} empresa(s). Arraste entre as etapas ou clique para abrir a ficha.</p></div>
        <div className="row">
          <div className="view-toggle">
            <button className={view === 'board' ? 'on' : ''} onClick={() => setView('board')}>Quadro</button>
            <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>Lista</button>
          </div>
          <button className="btn btn-light" onClick={() => download(`/leads/export?${query()}`, 'leads-acha-cliente.csv')}>Exportar CSV</button>
          <Link className="btn btn-primary" to="/app/buscar">Nova busca</Link>
        </div>
      </div>

      <div className="toolbar">
        <input className="input" style={{ minWidth: 220 }} placeholder="Buscar por nome, cidade..." value={filters.q} onChange={(e) => set('q', e.target.value)} />
        {view === 'list' && (
          <select className="select" value={filters.status} onChange={(e) => set('status', e.target.value)}>
            <option value="">Todas as etapas</option>{STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        )}
        <select className="select" value={filters.niche} onChange={(e) => set('niche', e.target.value)}>
          <option value="">Todos os segmentos</option>{niches.map((n) => <option key={n.key} value={n.key}>{n.label}</option>)}<option value="personalizado">Termo livre</option>
        </select>
        <select className="select" value={filters.sort} onChange={(e) => set('sort', e.target.value)}>
          <option value="recent">Mais recentes</option><option value="score">Maior prioridade</option><option value="distance">Mais perto</option><option value="name">Nome</option><option value="rating">Melhor nota</option>
        </select>
        <button className={`chip ${filters.hasEmail ? 'on' : ''}`} onClick={() => set('hasEmail', !filters.hasEmail)}>Com e-mail</button>
        <button className={`chip ${filters.noWebsite ? 'on' : ''}`} onClick={() => set('noWebsite', !filters.noWebsite)}>Sem site</button>
        {loading && <span className="spinner spinner-sm" />}
      </div>

      {!loading && data.total === 0 && !filters.q && !filters.niche && !filters.status ? (
        <div className="card empty"><div className="empty-icon"><KanbanSquare size={40} strokeWidth={1.6} /></div><h3>Nada no funil ainda</h3><p>As empresas de cada busca entram aqui na etapa "Novo".</p><Link className="btn btn-primary" to="/app/buscar">Fazer uma busca</Link></div>
      ) : view === 'board' ? (
        <div className="board">
          {STATUSES.map((s) => {
            const items = data.rows.filter((l) => l.status === s.key);
            const total = items.reduce((acc, l) => acc + Number(l.value || 0), 0);
            return (
              <div key={s.key} className={`column ${dropCol === s.key ? 'drop' : ''}`}
                onDragOver={(e) => { e.preventDefault(); setDropCol(s.key); }} onDragLeave={() => setDropCol(null)}
                onDrop={(e) => { e.preventDefault(); setDropCol(null); moveTo(dragId, s.key); }}>
                <div className="column-head"><span className="dot" style={{ background: s.color }} />{s.label}<span className="count">{items.length}</span></div>
                {total > 0 && <div className="tiny muted" style={{ margin: '-6px 4px 8px' }}>{money(total)}</div>}
                {items.slice(0, 150).map((l) => (
                  <div key={l.id} className="lead-card" draggable onDragStart={() => setDragId(l.id)} onClick={() => setOpenLead(l.id)}>
                    <b>{l.name}</b>
                    <div className="meta">{[l.city, km(l.distanceKm)].filter(Boolean).join(' · ')}</div>
                    <div className="row" style={{ gap: 4, marginTop: 6 }}>
                      {!l.hasWebsite && <span className="badge badge-warn">Sem site</span>}
                      {l.email && <span className={`badge ${l.emailStatus === 'sem_mx' ? 'badge-err' : 'badge-ok'}`}>{l.emailStatus === 'sem_mx' ? 'E-mail inválido' : 'E-mail'}</span>}
                      {l.isNew && <span className="badge badge-brand">Agendada</span>}
                      {l.value && <span className="badge">{money(l.value)}</span>}
                    </div>
                    {l.lastContactAt && <div className="tiny muted" style={{ marginTop: 4 }}>Contato {ago(l.lastContactAt)}</div>}
                  </div>
                ))}
                {items.length > 150 && <div className="tiny muted center">+{items.length - 150} na lista</div>}
              </div>
            );
          })}
        </div>
      ) : (
        <>
          {selected.size > 0 && (
            <div className="alert alert-info row">
              <b>{selected.size} selecionado(s)</b><span className="spacer" />
              <select className="select" style={{ width: 'auto' }} defaultValue="" onChange={(e) => e.target.value && bulk('status', e.target.value)}>
                <option value="">Mover para...</option>{STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
              <button className="btn btn-light btn-sm" onClick={() => navigate(`/app/campanhas/nova?ids=${[...selected].join(',')}`)}>✉️ Campanha</button>
              <button className="btn btn-danger btn-sm" onClick={() => bulk('delete')}>Excluir</button>
            </div>
          )}
          <div className="table-wrap">
            <table className="table">
              <thead><tr>
                <th style={{ width: 32 }}><input type="checkbox" checked={data.rows.length > 0 && data.rows.every((l) => selected.has(l.id))} onChange={(e) => setSelected(e.target.checked ? new Set(data.rows.map((l) => l.id)) : new Set())} /></th>
                <th>Negócio</th><th>Etapa</th><th>Contato</th><th>Distância</th><th>Prioridade</th><th>Último contato</th>
              </tr></thead>
              <tbody>
                {data.rows.map((l) => (
                  <tr key={l.id} className="clickable" onClick={() => setOpenLead(l.id)}>
                    <td onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={selected.has(l.id)} onChange={() => toggle(l.id)} /></td>
                    <td><b className="strong">{l.name}</b><div className="tiny muted">{[l.category, l.city].filter(Boolean).join(' · ')}</div></td>
                    <td><StatusBadge status={l.status} /></td>
                    <td className="small">{l.phone || '—'}{l.email && <div className="tiny muted">{l.email}</div>}</td>
                    <td className="small">{km(l.distanceKm)}</td>
                    <td><span className="badge badge-brand">{l.score}</span></td>
                    <td className="small muted">{l.lastContactAt ? ago(l.lastContactAt) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span className="muted">Página {page} de {Math.max(1, Math.ceil(data.total / 50))}</span>
            <button className="btn btn-light btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ Anterior</button>
            <button className="btn btn-light btn-sm" disabled={page * 50 >= data.total} onClick={() => setPage(page + 1)}>Próxima ›</button>
          </div>
        </>
      )}
      {openLead && <LeadDrawer leadId={openLead} onClose={() => setOpenLead(null)} onChange={update} onDelete={remove} />}
    </>
  );
}
