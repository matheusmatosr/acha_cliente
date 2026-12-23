import { useEffect, useState } from 'react';
import PlanCards from '../../components/PlanCards';
import { useAuth } from '../../lib/auth';
import { date, num } from '../../lib/format';
import { PLANS, SUPPORT_WHATSAPP } from '../../lib/plans';

export default function MyPlan() {
  const { account, user, refresh } = useAuth();
  const [cycle, setCycle] = useState('mensal');

  useEffect(() => { refresh(); }, []); // eslint-disable-line

  // Sem pagamento online: o pedido vai por WhatsApp e o administrador libera o plano.
  const choose = (plan) => {
    const name = PLANS.find((p) => p.key === plan)?.name || plan;
    const text = `Olá! Sou ${user.name} (${user.email}) e quero o plano ${name} (${cycle}) no Acha Cliente.`;
    window.open(`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(text)}`, '_blank');
  };

  const l = account.limits;
  return (
    <>
      <div className="page-head"><div><h1>Meu plano</h1><p>Cada plano tem cotas fixas: buscas por mês e e-mails por dia. A cota de buscas renova todo dia 1º.</p></div></div>
      <div className="alert alert-info">Para mudar de plano, escolha abaixo e fale com a gente pelo WhatsApp. Liberamos o acesso em seguida.</div>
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
      <PlanCards cycle={cycle} current={account.plan} onChoose={choose} />
      <p className="center small muted mt">Sem cobrança automática: o plano é liberado manualmente e vale pelo período combinado.</p>
    </>
  );
}
