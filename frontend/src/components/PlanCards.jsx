import { Link } from 'react-router-dom';
import { PLANS, PAID_PLANS, planItems, annualPrice } from '../lib/plans';
import { money } from '../lib/format';

const fmt = (v) => money(v).replace(',00', '');

// Cartões de plano: na página pública levam ao cadastro; no app chamam onChoose.
export default function PlanCards({ cycle, current, onChoose, busy }) {
  const list = onChoose ? PAID_PLANS : PLANS;
  return (
    <div className={`plans ${list.length === 3 ? 'three' : ''}`}>
      {list.map((p) => {
        const annual = cycle === 'anual' && p.price > 0;
        const isCurrent = current === p.key;
        return (
          <div key={p.key} className={`plan ${p.featured ? 'featured' : ''}`}>
            {p.featured && <span className="ribbon">Mais escolhido</span>}
            <h3>{p.name}</h3>
            <div className="for">{p.for}</div>
            <div className="price">{fmt(annual ? annualPrice(p) / 12 : p.price)}<small> /mês</small></div>
            <div className="price-note">{p.price === 0 ? 'Para sempre' : annual ? `${fmt(annualPrice(p))} à vista por 12 meses` : 'Pago a cada 30 dias'}</div>
            <ul>{planItems(p).map((it) => <li key={it} dangerouslySetInnerHTML={{ __html: it }} />)}</ul>
            {onChoose ? (
              <button className={`btn btn-block ${p.featured ? 'btn-primary' : 'btn-dark'}`} disabled={busy} onClick={() => onChoose(p.key)}>
                {isCurrent ? 'Pedir renovação' : `Pedir ${p.name}`}
              </button>
            ) : (
              <Link className={`btn btn-block ${p.featured ? 'btn-primary' : 'btn-dark'}`} to="/criar-conta">{p.price === 0 ? 'Criar conta' : `Começar com ${p.name}`}</Link>
            )}
          </div>
        );
      })}
    </div>
  );
}
