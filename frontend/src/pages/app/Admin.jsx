import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { date, num } from '../../lib/format';

export default function Admin() {
  const { user } = useAuth();
  const toast = useToast();
  const [accounts, setAccounts] = useState([]);
  const [optouts, setOptouts] = useState([]);
  const [q, setQ] = useState('');
  const load = () => api(`/admin/accounts${q ? `?q=${encodeURIComponent(q)}` : ''}`).then(setAccounts).catch((e) => toast(e.message, 'error'));
  useEffect(() => { if (user.isAdmin) { load(); api('/admin/optouts').then(setOptouts).catch(() => {}); } }, []); // eslint-disable-line

  if (!user.isAdmin) return <Navigate to="/app" replace />;
  const patch = async (a, body) => { try { await api(`/admin/accounts/${a.id}`, { method: 'PATCH', body }); toast('Conta atualizada.'); load(); } catch (e) { toast(e.message, 'error'); } };

  return (
    <>
      <div className="page-head"><div><h1>Administração</h1><p>{accounts.length} conta(s). Libere planos pagos por fora (Pix, transferência) ou dê créditos extras.</p></div>
        <div className="row"><input className="input" placeholder="Buscar conta" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} /><button className="btn btn-light" onClick={load}>Buscar</button></div></div>
      <div className="table-wrap mb">
        <table className="table">
          <thead><tr><th>Conta</th><th>Dono</th><th>Plano</th><th>Buscas no mês</th><th>Empresas</th><th>Criada</th><th>Ações</th></tr></thead>
          <tbody>{accounts.map((a) => {
            const owner = a.Users?.find((u) => u.role === 'owner') || a.Users?.[0];
            return (
              <tr key={a.id}>
                <td><b className="strong">{a.name}</b><div className="tiny muted">{a.Users?.length} usuário(s)</div></td>
                <td className="small">{owner?.email}<div className="tiny muted">último login {date(owner?.lastLoginAt) || '—'}</div></td>
                <td><span className="badge badge-brand">{a.plan}</span><div className="tiny muted">{a.planExpiresAt ? `até ${date(a.planExpiresAt)}` : ''}</div></td>
                <td>{num(a.searchesUsed)}</td><td>{num(a.leads)}</td><td className="small muted">{date(a.createdAt)}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <select className="select" style={{ width: 'auto' }} defaultValue="" onChange={(e) => { const [plan, cycle] = e.target.value.split(':'); if (plan) patch(a, { plan, cycle }); e.target.value = ''; }}>
                    <option value="">Liberar plano...</option><option value="essencial:mensal">Essencial 30 dias</option><option value="profissional:mensal">Profissional 30 dias</option><option value="equipe:mensal">Equipe 30 dias</option>
                    <option value="essencial:anual">Essencial 12 meses</option><option value="profissional:anual">Profissional 12 meses</option><option value="equipe:anual">Equipe 12 meses</option><option value="free">Voltar ao grátis</option>
                  </select>
                  <button className="btn btn-ghost btn-sm" onClick={() => { if (confirm('Zerar as buscas usadas neste mês?')) patch(a, { resetSearches: true }); }}>Zerar buscas</button>
                </td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      <div className="card"><div className="card-title">Pedidos de remoção de negócio ({optouts.length})</div>
        {optouts.length ? <div className="table-wrap"><table className="table"><thead><tr><th>Negócio</th><th>Contato</th><th>Cidade</th><th>Quando</th></tr></thead>
          <tbody>{optouts.map((o) => <tr key={o.id}><td><b className="strong">{o.name}</b>{o.message && <div className="tiny muted">{o.message}</div>}</td><td className="small">{[o.phone, o.email, o.website].filter(Boolean).join(' · ')}</td><td className="small">{o.city}</td><td className="small muted">{date(o.createdAt)}</td></tr>)}</tbody></table></div>
          : <p className="small muted">Nenhum pedido.</p>}
      </div>
    </>
  );
}
