import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import LeadDrawer from '../../components/LeadDrawer';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { STATUSES, ago, money, num, date } from '../../lib/format';
import { ArrowLeftRight, Mail, MessageCircle, StickyNote, Phone, Circle } from 'lucide-react';

const ICON = { status: ArrowLeftRight, email: Mail, whatsapp: MessageCircle, note: StickyNote, call: Phone };

export default function Dashboard() {
  const { user, account } = useAuth();
  const [d, setD] = useState(null);
  const [openLead, setOpenLead] = useState(null);
  const load = () => api('/account/dashboard').then(setD).catch(() => {});
  useEffect(() => { load(); }, []);

  if (!d) return <div className="page-loading"><span className="spinner" /></div>;
  const max = Math.max(1, ...STATUSES.map((s) => d.byStatus[s.key] || 0));
  const contacted = d.totalLeads - (d.byStatus.novo || 0);
  const replied = (d.byStatus.respondeu || 0) + (d.byStatus.negociando || 0) + (d.byStatus.fechado || 0);
  const replyRate = contacted ? Math.round((replied / contacted) * 100) : 0;

  return (
    <>
      <div className="page-head">
        <div><h1>Olá, {user.name.split(' ')[0]}</h1><p>Plano {account.planName}{account.planExpiresAt ? ` até ${date(account.planExpiresAt)}` : ''} · {d.searches.used} de {d.searches.limit} buscas usadas este mês</p></div>
        <Link className="btn btn-primary" to="/app/buscar">Nova busca</Link>
      </div>

      {d.totalLeads === 0 && (
        <div className="card mb onboarding">
          <h3 style={{ marginBottom: 10 }}>Primeiros passos</h3>
          <ol className="small">
            <li><Link to="/app/config">Diga o que você vende</Link> e conecte o e-mail de envio.</li>
            <li><Link to="/app/buscar">Faça uma busca</Link> na região onde você quer clientes.</li>
            <li><Link to="/app/modelos">Revise os modelos</Link> e crie sua primeira campanha.</li>
          </ol>
        </div>
      )}

      <div className="stats">
        <div className="stat"><div className="label">Empresas no funil</div><div className="value">{num(d.totalLeads)}</div><div className="sub">+{num(d.newThisWeek)} nos últimos 7 dias · {num(d.withEmail)} com e-mail</div></div>
        <div className="stat"><div className="label">E-mails enviados</div><div className="value">{num(d.emailsTotal)}</div><div className="sub">{num(d.emailsToday)} de {num(d.emailDaily)} hoje · {d.activeCampaigns} campanha(s) ativa(s)</div></div>
        <div className="stat"><div className="label">Taxa de resposta</div><div className="value">{replyRate}%</div><div className="sub">{num(replied)} de {num(contacted)} contatadas</div></div>
        <div className="stat"><div className="label">Fechados</div><div className="value">{num(d.byStatus.fechado || 0)}</div><div className="sub">{money(d.closedValue)} em vendas</div></div>
      </div>

      <div className="dash-grid">
        <div className="card funnel-card">
          <div className="card-title">Etapas do funil <Link className="small" to="/app/funil">Abrir funil</Link></div>
          <div className="funnel">
            {STATUSES.map((s) => {
              const n = d.byStatus[s.key] || 0;
              const pct = d.totalLeads ? Math.round((n / d.totalLeads) * 100) : 0;
              return (
                <Link key={s.key} to="/app/funil" className={`funnel-row${n ? '' : ' empty'}`} style={{ '--c': s.color }}>
                  <span className="funnel-label"><i />{s.label}</span>
                  <span className="funnel-num"><b>{num(n)}</b><small>{pct}%</small></span>
                  <div className="funnel-bar"><i style={{ width: n ? `max(6px, ${(n / max) * 100}%)` : 0 }} /></div>
                </Link>
              );
            })}
          </div>
          <div className="row mt" style={{ gap: 8 }}>
            <Link className="btn btn-light btn-sm" to="/app/campanhas/nova">Nova campanha</Link>
            <Link className="btn btn-light btn-sm" to="/app/whatsapp">Abrir fila do WhatsApp</Link>
          </div>
        </div>
        <div className="card">
          <div className="card-title">Últimas ações</div>
          {d.recent.length ? (
            <ul className="feed">
              {d.recent.map((e) => (
                <li key={e.id}><span className="ico">{(() => { const I = ICON[e.type] || Circle; return <I size={14} />; })()}</span>
                  <div><a href="#lead" onClick={(ev) => { ev.preventDefault(); setOpenLead(e.leadId); }}><b>{e.leadName}</b></a><div className="small">{e.description}</div><div className="tiny muted">{ago(e.createdAt)}{e.User ? ` · ${e.User.name}` : ''}</div></div>
                </li>
              ))}
            </ul>
          ) : <p className="small muted">E-mails, conversas e mudanças de etapa aparecem aqui.</p>}
        </div>
      </div>

      <div className="card mt">
        <div className="card-title">Encontradas pelas buscas agendadas <Link className="small" to="/app/buscas">{d.autoSearches} agendada(s)</Link></div>
        {d.scheduledNews.length ? (
          <div className="table-wrap"><table className="table"><tbody>
            {d.scheduledNews.map((l) => (
              <tr key={l.id} className="clickable" onClick={() => setOpenLead(l.id)}><td><b className="strong">{l.name}</b><div className="tiny muted">{l.reason}</div></td><td className="small muted">{l.city}</td><td className="small muted">{ago(l.createdAt)}</td></tr>
            ))}
          </tbody></table></div>
        ) : <p className="small muted">Agende uma busca salva (planos Profissional e Equipe) e as empresas que aparecerem depois ficam listadas aqui.</p>}
      </div>
      {openLead && <LeadDrawer leadId={openLead} onClose={() => { setOpenLead(null); load(); }} />}
    </>
  );
}
