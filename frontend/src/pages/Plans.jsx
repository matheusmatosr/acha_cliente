import { useState } from 'react';
import { PublicHeader, PublicFooter } from '../components/PublicLayout';
import PlanCards from '../components/PlanCards';
import Faq from '../components/Faq';
import { PLANS, COMPARE } from '../lib/plans';

const FAQ = [
  ['O que conta como uma busca?', 'Cada vez que você roda uma busca por raio, inclusive quando repete uma busca salva ou quando uma busca agendada roda sozinha. Se a busca falhar, ela não é descontada. A cota renova todo dia 1º.'],
  ['O que acontece se eu passar do limite de e-mails do dia?', 'Nada é perdido: os envios que sobraram ficam na fila e continuam no dia seguinte, respeitando o horário comercial.'],
  ['Como funciona o pagamento?', 'Cartão ou boleto pela Stripe. O plano mensal vale por 30 dias e o anual por 12 meses, com 20% de desconto. Não há renovação automática: você renova quando quiser.'],
  ['Posso trocar de plano depois?', 'Pode, a qualquer momento, pela página Meu plano dentro do app.'],
  ['E se eu não renovar?', 'A conta volta para o plano grátis. Contatos, histórico e modelos continuam salvos.'],
];

const cell = (v) => (v === true ? <span className="yes">✓</span> : v === false ? <span className="no">—</span> : v);

export default function Plans() {
  const [cycle, setCycle] = useState('mensal');
  return (
    <>
      <PublicHeader />
      <section className="section" style={{ paddingTop: 64 }}>
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Planos e preços</span>
            <h2>Um cliente fechado paga meses de ferramenta.</h2>
            <p>Comece grátis. Cada plano tem uma cota clara de buscas e e-mails, sem créditos para calcular.</p>
          </div>
          <div className="center">
            <div className="cycle-toggle">
              <button className={cycle === 'mensal' ? 'on' : ''} onClick={() => setCycle('mensal')}>Mensal</button>
              <button className={cycle === 'anual' ? 'on' : ''} onClick={() => setCycle('anual')}>Anual <span className="save">−20%</span></button>
            </div>
          </div>
          <PlanCards cycle={cycle} />
          <p className="plans-note">Cartão ou boleto pela Stripe · Sem fidelidade · Sem renovação automática</p>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="section-head"><span className="eyebrow">Comparativo</span><h2>Compare os planos.</h2></div>
          <div className="compare-wrap">
            <table className="compare">
              <thead><tr><th>Recurso</th>{PLANS.map((p) => <th key={p.key}>{p.name}</th>)}</tr></thead>
              <tbody>
                {COMPARE.map(([label, get]) => (
                  <tr key={label}><td>{label}</td>{PLANS.map((p) => <td key={p.key}>{cell(get(p))}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head"><h2>Ficou alguma dúvida?</h2></div>
          <Faq items={FAQ} />
        </div>
      </section>
      <PublicFooter />
    </>
  );
}
