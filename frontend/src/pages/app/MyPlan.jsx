import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import PlanCards from '../../components/PlanCards';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { useToast } from '../../lib/toast';
import { date, num } from '../../lib/format';

export default function MyPlan() {
  const { account, user, refresh } = useAuth();
  const toast = useToast();
  const [params] = useSearchParams();
  const [cycle, setCycle] = useState('mensal');
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);
  const status = params.get('pagamento');

  useEffect(() => { api('/billing/plans').then((r) => setOnline(r.online)).catch(() => {}); refresh(); }, []); // eslint-disable-line

  const choose = async (plan) => {
    if (user.role !== 'owner') return toast('Só o dono da conta pode mudar o plano.', 'error');
    setBusy(true);
    try { const r = await api('/billing/checkout', { method: 'POST', body: { plan, cycle } }); location.href = r.url; } catch (e) { toast(e.message, 'error'); setBusy(false); }
  };

  const l = account.limits;
  return (
    <>
      <div className="page-head"><div><h1>Meu plano</h1><p>Cada plano tem cotas fixas: buscas por mês e e-mails por dia. A cota de buscas renova todo dia 1º.</p></div></div>
      {status === 'ok' && <div className="alert alert-ok">Pagamento recebido! Se o plano ainda não mudou, aguarde alguns segundos e recarregue (boleto libera após a confirmação do banco).</div>}
      {status === 'cancelado' && <div className="alert alert-warn">Pagamento cancelado. Nada foi cobrado.</div>}
      {!online && <div className="alert alert-info">O pagamento online ainda não foi ativado neste servidor. Fale com o suporte para liberar o plano manualmente.</div>}
      <div className="stats">
        <div className="stat"><div className="label">Plano atual</div><div className="value">{account.planName}</div><div className="sub">{account.planExpiresAt ? `válido até ${date(account.planExpiresAt)}` : 'sem vencimento'}</div></div>
        <div className="stat"><div className="label">Buscas do mês</div><div className="value">{account.searchesUsed} <small className="muted" style={{ fontSize: 15 }}>de {l.searchesPerMonth}</small></div><div className="sub">até {l.maxPerSearch} empresas por busca</div></div>
        <div className="stat"><div className="label">E-mails por dia</div><div className="value">{num(l.emailDaily)}</div><div className="sub">WhatsApp: {l.whatsappDaily ? `${l.whatsappDaily} por dia` : 'sem limite diário'}</div></div>
        <div className="stat"><div className="label">Equipe</div><div className="value">{l.team}</div><div className="sub">buscas agendadas: {{ none: 'não', weekly: 'semanais', daily: 'diárias' }[l.scheduled]}</div></div>
      </div>
      <div className="center">
        <div className="cycle-toggle">
          <button className={cycle === 'mensal' ? 'on' : ''} onClick={() => setCycle('mensal')}>Mensal</button>
          <button className={cycle === 'anual' ? 'on' : ''} onClick={() => setCycle('anual')}>Anual <span className="save">−20%</span></button>
        </div>
      </div>
      <PlanCards cycle={cycle} current={account.plan} onChoose={choose} busy={busy} />
      <p className="center small muted mt">Pagamento por cartão ou boleto via Stripe. Sem renovação automática: você renova quando quiser.</p>
    </>
  );
}
