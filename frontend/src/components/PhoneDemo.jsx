import { useEffect, useState } from 'react';
import { MapPin, MailCheck, Scissors, PawPrint, Stethoscope, Send, Reply, BadgeCheck } from 'lucide-react';

const TABS = ['Busque', 'Analise', 'Envie', 'Responda'];
const PINS = [[38, 34], [62, 40], [46, 62], [30, 56], [70, 64], [55, 26], [22, 38], [78, 30]];
const ITEMS = [
  { Icon: Scissors, name: 'Barbearia Navalha Fina', meta: '0,8 km · ★ 4,8 · sem site', tag: 'Prioridade alta' },
  { Icon: PawPrint, name: 'Pet Amigo Banho & Tosa', meta: '1,4 km · ★ 4,1 · só Instagram', tag: 'Só rede social' },
  { Icon: Stethoscope, name: 'Clínica Sorriso Leve', meta: '2,1 km · ★ 3,9 · 12 avaliações', tag: 'Nota baixa' },
];

// Demonstração animada do fluxo (dados fictícios).
export default function PhoneDemo() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => (s + 1) % 4), 2800);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="phone-wrap">
      <div className="float-card float-a"><span className="ico"><MapPin size={18} /></span><div><b>Raio de 3 km</b><span className="muted">Centro · Barbearias</span></div></div>
      <div className="float-card float-b"><span className="ico"><MailCheck size={18} /></span><div><b>38 e-mails enviados</b><span className="muted">hoje, no piloto automático</span></div></div>
      <div className="phone">
        <div className="phone-screen">
          <div className="phone-notch" />
          <div className="phone-status"><span>9:41</span><span>●●● 5G</span></div>
          <div className="phone-tabs">{TABS.map((t, i) => <span key={t} className={i === step ? 'on' : ''}>{t}</span>)}</div>
          <div className="phone-body">
            <div className="phone-map">
              <div className="phone-radius" />
              {PINS.map(([x, y], i) => (
                <span key={i} className={`phone-pin ${step >= 1 ? 'show' : ''} ${i > 4 ? 'gray' : ''}`} style={{ left: `${x}%`, top: `${y}%`, transitionDelay: `${i * 80}ms` }} />
              ))}
            </div>
            <div className="phone-list">
              {ITEMS.map(({ Icon, ...it }, i) => {
                const replied = step === 3 && i === 0;
                return (
                  <div key={it.name} className={`phone-item ${step >= 1 ? 'show' : ''}`} style={{ transitionDelay: `${200 + i * 150}ms` }}>
                    <span className="av"><Icon size={17} /></span>
                    <div><b>{it.name}</b><small>{it.meta}</small></div>
                    <span className={`tag ${replied ? 'ok' : ''}`}>{replied ? 'Respondeu' : it.tag}</span>
                  </div>
                );
              })}
            </div>
            <div className={`phone-mail ${step === 2 ? 'show' : ''}`}>
              <div className="phone-mail-head"><Send size={13} /> Enviando para <b>Barbearia Navalha Fina</b></div>
              <div className="phone-mail-sub"><BadgeCheck size={12} /> e-mail verificado</div>
              <div style={{ opacity: .75, marginTop: 4 }}>"Oi, pessoal da Navalha Fina! Vi que vocês..."</div>
              <div className="bar"><i /></div>
            </div>
            <div className={`phone-mail reply ${step === 3 ? 'show' : ''}`}>
              <div className="phone-mail-head"><Reply size={13} /> <b>Navalha Fina</b> respondeu</div>
              <div style={{ opacity: .85, marginTop: 4 }}>"Opa, tenho interesse! Podemos conversar amanhã?"</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
