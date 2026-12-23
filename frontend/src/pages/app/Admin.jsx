import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Check, Ban, RotateCcw, Trash2, Search, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { date, num } from '../../lib/format';

const TABS = [
  { key: 'pendente', label: 'Aguardando liberação' },
  { key: 'ativo', label: 'Ativas' },
  { key: 'bloqueado', label: 'Bloqueadas' },
  { key: '', label: 'Todas' },
];
const STATUS = { pendente: ['badge-warn', 'Aguardando'], ativo: ['badge-ok', 'Ativa'], bloqueado: ['badge-err', 'Bloqueada'] };
const PLAN_OPTIONS = [
  ['essencial:mensal', 'Essencial 30 dias'], ['profissional:mensal', 'Profissional 30 dias'], ['equipe:mensal', 'Equipe 30 dias'],
  ['essencial:anual', 'Essencial 12 meses'], ['profissional:anual', 'Profissional 12 meses'], ['equipe:anual', 'Equipe 12 meses'], ['free', 'Grátis'],
];

export default function Admin() {
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState({ accounts: [], totals: {} });
  const [optouts, setOptouts] = useState([]);
  const [tab, setTab] = useState('pendente');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const load = (status = tab) => {
    setLoading(true);
    const qs = new URLSearchParams({ ...(status ? { status } : {}), ...(q ? { q } : {}) });
    return api(`/admin/accounts?${qs}`).then(setData).catch((e) => toast(e.message, 'error')).finally(() => setLoading(false));
  };
  useEffect(() => {
    if (!user.isAdmin) return;
    // Sem pendentes, abre direto nas ativas.
    api('/admin/accounts?status=pendente').then((r) => { const t = r.totals.pendente ? 'pendente' : 'ativo'; setTab(t); load(t); }).catch((e) => toast(e.message, 'error'));
    api('/admin/optouts').then(setOptouts).catch(() => {});
  }, []); // eslint-disable-line

  if (!user.isAdmin) return <Navigate to="/app" replace />;

  const patch = async (a, body, msg) => {
    try { await api(`/admin/accounts/${a.id}`, { method: 'PATCH', body }); toast(msg || 'Conta atualizada.'); load(); } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async (a, owner) => {
    if (!confirm(`Excluir a conta de ${owner?.email || a.name}? Todos os dados dela serão apagados, sem volta.`)) return;
    try { await api(`/admin/accounts/${a.id}`, { method: 'DELETE' }); toast('Conta excluída.'); load(); } catch (e) { toast(e.message, 'error'); }
  };
  const changeTab = (t) => { setTab(t); load(t); };
  const { accounts, totals } = data;
  const all = (totals.pendente || 0) + (totals.ativo || 0) + (totals.bloqueado || 0);

  return (
    <>
      <div className="page-head">
        <div><h1>Administração</h1><p>Libere o acesso de quem se cadastrou, defina o plano e bloqueie quando precisar.</p></div>
        <form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); load(); }}>
          <input className="input" placeholder="Nome ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn btn-light"><Search size={15} /> Buscar</button>
        </form>
      </div>

      <div className="row mb" style={{ flexWrap: 'wrap', gap: 8 }}>
        {TABS.map((t) => {
          const n = t.key ? totals[t.key] || 0 : all;
          return (
            <button key={t.label} type="button" className={`chip ${tab === t.key ? 'on' : ''}`} onClick={() => changeTab(t.key)}>
              {t.label} <b style={{ marginLeft: 4 }}>{n}</b>
            </button>
          );
        })}
      </div>

      {loading ? <div className="page-loading"><span className="spinner" /></div> : !accounts.length ? (
        <div className="card empty mb">
          <div className="empty-icon"><Users size={40} strokeWidth={1.6} /></div>
          <h3>{tab === 'pendente' ? 'Ninguém aguardando liberação' : 'Nenhuma conta aqui'}</h3>
          <p>{tab === 'pendente' ? 'Quando alguém se cadastrar, aparece aqui para você liberar.' : 'Tente outra aba ou outra busca.'}</p>
        </div>
      ) : (
        <div className="table-wrap mb">
          <table className="table">
            <thead><tr><th>Pessoa</th><th>Situação</th><th>Plano</th><th>Uso</th><th>Cadastro</th><th>Ações</th></tr></thead>
            <tbody>{accounts.map((a) => {
              const owner = a.Users?.find((u) => u.role === 'owner') || a.Users?.[0];
              const isAdmin = a.Users?.some((u) => u.isAdmin);
              const [cls, label] = STATUS[a.status] || STATUS.ativo;
              return (
                <tr key={a.id}>
                  <td>
                    <b className="strong">{owner?.name || a.name}</b>{isAdmin && <span className="badge badge-brand" style={{ marginLeft: 6 }}>Admin</span>}
                    <div className="small">{owner?.email}</div>
                    <div className="tiny muted">{a.name !== owner?.name ? `${a.name} · ` : ''}{a.Users?.length} usuário(s)</div>
                  </td>
                  <td><span className={`badge ${cls}`}>{label}</span></td>
                  <td><span className="badge badge-brand">{a.plan}</span><div className="tiny muted">{a.planExpiresAt ? `até ${date(a.planExpiresAt)}` : ''}</div></td>
                  <td className="small">{num(a.searchesUsed)} busca(s)<div className="tiny muted">{num(a.leads)} empresa(s)</div></td>
                  <td className="small muted">{date(a.createdAt)}<div className="tiny">último login {date(owner?.lastLoginAt) || '—'}</div></td>
                  <td>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      {a.status === 'pendente' && <button className="btn btn-primary btn-sm" onClick={() => patch(a, { status: 'ativo' }, 'Acesso liberado.')}><Check size={14} /> Liberar</button>}
                      {a.status === 'bloqueado' && <button className="btn btn-light btn-sm" onClick={() => patch(a, { status: 'ativo' }, 'Acesso reativado.')}><RotateCcw size={14} /> Reativar</button>}
                      <select className="select" style={{ width: 'auto', padding: '6px 30px 6px 10px', fontSize: 13 }} defaultValue="" onChange={(e) => {
                        const [plan, cycle] = e.target.value.split(':'); e.target.value = '';
                        if (plan) patch(a, { plan, cycle, ...(a.status === 'pendente' ? { status: 'ativo' } : {}) }, a.status === 'pendente' ? 'Acesso liberado com o plano.' : 'Plano atualizado.');
                      }}>
                        <option value="">{a.status === 'pendente' ? 'Liberar com plano...' : 'Mudar plano...'}</option>
                        {PLAN_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                      {!isAdmin && a.status !== 'bloqueado' && <button className="btn btn-ghost btn-sm" title="Bloquear acesso" onClick={() => { if (confirm(`Bloquear o acesso de ${owner?.email}?`)) patch(a, { status: 'bloqueado' }, 'Acesso bloqueado.'); }}><Ban size={14} /> Bloquear</button>}
                      {a.status === 'ativo' && <button className="btn btn-ghost btn-sm" onClick={() => { if (confirm('Zerar as buscas usadas neste mês?')) patch(a, { resetSearches: true }, 'Buscas zeradas.'); }}>Zerar buscas</button>}
                      {!isAdmin && <button className="btn btn-ghost btn-sm" title="Excluir conta" onClick={() => remove(a, owner)}><Trash2 size={14} /></button>}
                    </div>
                  </td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}

      <div className="card"><div className="card-title">Pedidos de remoção de negócio ({optouts.length})</div>
        {optouts.length ? <div className="table-wrap"><table className="table"><thead><tr><th>Negócio</th><th>Contato</th><th>Cidade</th><th>Quando</th></tr></thead>
          <tbody>{optouts.map((o) => <tr key={o.id}><td><b className="strong">{o.name}</b>{o.message && <div className="tiny muted">{o.message}</div>}</td><td className="small">{[o.phone, o.email, o.website].filter(Boolean).join(' · ')}</td><td className="small">{o.city}</td><td className="small muted">{date(o.createdAt)}</td></tr>)}</tbody></table></div>
          : <p className="small muted">Nenhum pedido.</p>}
      </div>
    </>
  );
}
