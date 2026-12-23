import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../../components/Modal';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';

export default function Team() {
  const { user, account } = useAuth();
  const toast = useToast();
  const [team, setTeam] = useState(null);
  const [stats, setStats] = useState(null);
  const [days, setDays] = useState(30);
  const [add, setAdd] = useState(null);
  const load = () => api('/account/team').then(setTeam);
  useEffect(() => { load(); }, []);
  useEffect(() => { if (account.limits.teamPanel) api(`/account/team/stats?days=${days}`).then(setStats).catch(() => {}); }, [days, account.limits.teamPanel]);

  const create = async () => {
    try { await api('/account/team', { method: 'POST', body: add }); toast('Pessoa adicionada. Envie o e-mail e a senha para ela entrar.'); setAdd(null); load(); } catch (e) { toast(e.message, 'error'); }
  };
  const remove = async (u) => { if (!confirm(`Remover ${u.name} da equipe?`)) return; await api(`/account/team/${u.id}`, { method: 'DELETE' }); load(); };

  if (!team) return <div className="page-loading"><span className="spinner" /></div>;
  const owner = user.role === 'owner';
  return (
    <>
      <div className="page-head">
        <div><h1>Equipe</h1><p>{team.users.length} de {team.limit} pessoa(s) no plano {account.planName}.</p></div>
        {owner && <button className="btn btn-primary" disabled={team.users.length >= team.limit} onClick={() => setAdd({ name: '', email: '', password: '' })}>+ Adicionar pessoa</button>}
      </div>
      {team.users.length >= team.limit && team.limit < 8 && <div className="alert alert-info">Seu plano chegou ao limite de pessoas. O Profissional permite 3 e o Equipe, 8, com painel de resultados. <Link to="/app/plano">Ver planos</Link></div>}
      <div className="table-wrap mb">
        <table className="table"><thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th /></tr></thead>
          <tbody>{team.users.map((u) => (
            <tr key={u.id}><td><b className="strong">{u.name}</b></td><td className="small">{u.email}</td><td>{u.role === 'owner' ? <span className="badge badge-brand">Dono</span> : <span className="badge">Equipe</span>}</td>
              <td>{owner && u.role !== 'owner' && <button className="btn btn-danger btn-sm" onClick={() => remove(u)}>Remover</button>}</td></tr>
          ))}</tbody></table>
      </div>
      <div className="card">
        <div className="card-title">Painel da equipe
          {stats && <select className="select" style={{ width: 'auto' }} value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={7}>7 dias</option><option value={30}>30 dias</option><option value={90}>90 dias</option></select>}
        </div>
        {!account.limits.teamPanel ? <p className="small muted">Contatos, respostas e fechamentos de cada pessoa. Disponível no plano Equipe.</p> : !stats ? <span className="spinner" /> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Pessoa</th><th>Contatos</th><th>Respostas</th><th>Fechados</th><th>Taxa de resposta</th></tr></thead>
            <tbody>{stats.stats.sort((a, b) => b.fechados - a.fechados || b.contatos - a.contatos).map((s) => (
              <tr key={s.user.id}><td><b className="strong">{s.user.name}</b></td><td>{s.contatos}</td><td>{s.respostas}</td><td><b>{s.fechados}</b></td><td>{s.contatos ? `${Math.round((s.respostas / s.contatos) * 100)}%` : '—'}</td></tr>
            ))}</tbody></table></div>
        )}
      </div>
      {add && (
        <Modal title="Adicionar pessoa" onClose={() => setAdd(null)} footer={<><button className="btn btn-ghost" onClick={() => setAdd(null)}>Cancelar</button><button className="btn btn-primary" onClick={create}>Adicionar</button></>}>
          <label className="field"><span>Nome</span><input className="input" value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></label>
          <label className="field"><span>E-mail</span><input className="input" type="email" value={add.email} onChange={(e) => setAdd({ ...add, email: e.target.value })} /></label>
          <label className="field"><span>Senha inicial</span><input className="input" value={add.password} onChange={(e) => setAdd({ ...add, password: e.target.value })} /><small>A pessoa pode trocar depois em Configurações.</small></label>
        </Modal>
      )}
    </>
  );
}
