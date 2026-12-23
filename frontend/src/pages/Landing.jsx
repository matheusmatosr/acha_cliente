import { Link } from 'react-router-dom';
import {
  MapPin, Search, Send, Handshake, Radar, Rocket, TrendingUp, Check, Target, MailCheck, Sparkles, CalendarClock,
  MessageCircle, Users, Laptop, Megaphone, Calculator, Bot, Briefcase, Store, Sun, Shield, Lock, ShieldCheck, MailX,
} from 'lucide-react';
import { PublicHeader, PublicFooter } from '../components/PublicLayout';
import PhoneDemo from '../components/PhoneDemo';
import Faq from '../components/Faq';

const NICHES = ['Barbearias', 'Salões de beleza', 'Dentistas', 'Clínicas de estética', 'Pet shops', 'Academias', 'Restaurantes', 'Pizzarias', 'Hamburguerias', 'Oficinas', 'Imobiliárias', 'Contabilidades', 'Advocacia', 'Psicólogos', 'Óticas', 'Padarias'];

const STEPS = [
  [MapPin, 'Marque o raio', 'Escolha um endereço, o raio em km e o tipo de negócio que você quer atender.'],
  [Search, 'Veja quem precisa', 'Cada empresa vem com telefone, site, nota e o motivo para abordar, já ordenada por prioridade.'],
  [Send, 'Aborde no automático', 'E-mails personalizados saem sozinhos, no seu ritmo. No WhatsApp, a mensagem já vem pronta.'],
  [Handshake, 'Feche no funil', 'Acompanhe cada conversa do primeiro contato ao fechado, com histórico e anotações.'],
];

const TRIO = [
  [Radar, 'Busca por raio', 'Busque por km a partir de qualquer ponto do Brasil.', ['34 nichos prontos ou termo livre', 'Mapa com o círculo do raio e os pinos', 'Filtros: sem site, com e-mail, com telefone', 'Busca o e-mail no site de cada empresa']],
  [Rocket, 'Abordagem automática', 'E-mail em sequência e WhatsApp com mensagem pronta.', ['Modelos com {nome}, {cidade}, {motivo}...', 'Intervalo, limite diário e horário comercial', 'Lembrete automático para quem não respondeu', 'Descadastro com 1 clique, sempre']],
  [TrendingUp, 'Funil de vendas', 'Cada empresa vira um card que anda até o fechado.', ['Quadro arrastável ou lista', 'Histórico de e-mails, mensagens e anotações', 'Valor de cada negócio fechado', 'Painel da equipe no plano Equipe']],
];

const FEATURES = [
  [Target, 'Motivo de cada abordagem', 'O sistema explica por que aquela empresa é um bom alvo para o que você vende e dá uma nota de prioridade.'],
  [MailCheck, 'E-mail verificado', 'Antes de enviar, confere se o domínio recebe mensagens. Menos e-mail voltando, melhor reputação.', true],
  [Sparkles, 'Escrever com IA', 'Diga o que você vende e para quem. A IA escreve o modelo e você só revisa.', true],
  [CalendarClock, 'Buscas agendadas', 'Suas buscas salvas rodam sozinhas toda semana ou todo dia e trazem só empresas novas.'],
  [MessageCircle, 'Fila do WhatsApp', 'Um negócio por vez, com a mensagem pronta no seu WhatsApp. Dezenas de abordagens em minutos.'],
  [Users, 'Equipe', 'Cada pessoa com o seu acesso e um painel de quem abordou, teve resposta e fechou.'],
];

const AUDIENCE = [
  [Laptop, 'Freelancers de sites', 'Ache quem ainda não tem site ou tem um site fraco.'],
  [Megaphone, 'Agências e social media', 'Negócios com nota baixa ou pouca presença online.'],
  [Calculator, 'Contadores', 'Comércios e prestadores de serviço do seu bairro.'],
  [Bot, 'IA e automação', 'Quem atende só por telefone e precisa de um agente 24h.'],
  [Briefcase, 'Representantes comerciais', 'Trabalhe seu território por raio, rua por rua.'],
  [Store, 'Revendas de sistemas', 'ERP, PDV, agenda, cardápio digital, maquininha.'],
  [Sun, 'Energia solar', 'Comércios com conta de luz alta perto de você.'],
  [Shield, 'Segurança e serviços', 'CFTV, limpeza, dedetização, internet empresarial.'],
];

const FAQ = [
  ['Preciso pagar para começar?', 'Não. A conta grátis já vem com 4 buscas por mês e 15 e-mails por dia para você testar na sua região. Quando quiser mais volume, escolhe um plano lá dentro, a partir de R$ 79 por mês.'],
  ['Funciona na minha cidade?', 'Funciona em qualquer cidade do Brasil. Você marca um ponto no mapa, escolhe o raio em km e o tipo de negócio. A busca usa informações públicas que os próprios negócios publicam em mapas na internet.'],
  ['Como funciona o e-mail automático?', 'Você escreve um modelo com variáveis como {nome} e {cidade} (ou pede para a IA escrever), escolhe quem vai receber e o ritmo, por exemplo 1 e-mail a cada 2 minutos, só em horário comercial. O sistema envia sozinho pelo seu próprio e-mail, registra tudo no funil e manda um lembrete para quem não respondeu.'],
  ['E se o negócio não quiser receber?', 'Todo e-mail sai com o seu nome, a identificação da sua empresa e um link para sair da lista. Quem clica nunca mais recebe nada da sua conta. E qualquer negócio pode pedir para ser removido da nossa base.'],
  ['Meu WhatsApp fica seguro?', 'Fica. No WhatsApp não existe disparo em massa: a Fila do WhatsApp abre a conversa com a mensagem pronta, um negócio por vez, e você confere e envia. Ritmo de gente, não de robô.'],
  ['Serve para o que eu vendo?', 'Se o seu cliente é uma empresa local, serve. Você diz nas configurações o que oferece (sites, marketing, automação, sistemas ou outro) e o motivo de cada abordagem se ajusta a isso.'],
];

export default function Landing() {
  return (
    <>
      <PublicHeader />

      <section className="hero">
        <div className="container">
          <div>
            <span className="eyebrow"><MapPin size={14} /> Prospecção por raio · e-mail automático · WhatsApp</span>
            <h1>Seus próximos clientes estão a <em>poucos km</em> de você.</h1>
            <p className="lead">Marque um ponto no mapa, escolha o raio e o nicho. O Acha Cliente encontra as empresas da região, mostra quem precisa do que você vende e manda a abordagem por e-mail, no piloto automático.</p>
            <div className="hero-cta">
              <Link to="/criar-conta" className="btn btn-primary btn-lg">Começar grátis</Link>
              <a href="#como" className="btn btn-light btn-lg">Ver como funciona</a>
            </div>
            <div className="hero-note">Conta grátis em 1 minuto, sem cartão.</div>
            <div className="hero-proof">
              <div><b>34+</b>nichos prontos</div>
              <div><b>até 50 km</b>de raio por busca</div>
              <div><b>24h</b>envio automático</div>
            </div>
          </div>
          <PhoneDemo />
        </div>
      </section>

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">{[...NICHES, ...NICHES].map((n, i) => <span key={i}>{n}</span>)}</div>
      </div>

      <section className="section" id="como">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Como funciona</span>
            <h2>Do mapa ao fechamento, em 4 passos.</h2>
            <p>Sem planilha, sem ligação fria, sem passar o dia procurando contato no Google.</p>
          </div>
          <div className="steps">
            {STEPS.map(([Icon, title, text]) => (
              <div key={title} className="step"><div className="ico"><Icon size={22} /></div><h3>{title}</h3><p>{text}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Por dentro do Acha Cliente</span>
            <h2>A busca acha. O e-mail chama. O funil fecha.</h2>
            <p>Tudo num app só, no computador ou no celular.</p>
          </div>
          <div className="trio">
            {TRIO.map(([Icon, title, text, items]) => (
              <div key={title} className="trio-card">
                <div className="ico"><Icon size={24} /></div>
                <h3>{title}</h3>
                <p>{text}</p>
                <ul>{items.map((it) => <li key={it}><Check size={15} strokeWidth={3} />{it}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-dark" id="recursos">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow" style={{ background: 'rgba(255,90,31,.15)', color: '#ffb08f' }}>Recursos</span>
            <h2>Tudo o que você precisa para prospectar todo dia.</h2>
            <p style={{ color: '#94a3b8' }}>Feito para quem vende para negócios locais.</p>
          </div>
          <div className="features">
            {FEATURES.map(([Icon, title, text, isNew]) => (
              <div key={title} className="feature">
                <div className="ico"><Icon size={20} /></div>
                <h3>{title}{isNew && <span className="new">Novo</span>}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="para-quem">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Para quem é</span>
            <h2>Para quem vende para empresas da região.</h2>
            <p>Se o seu cliente é um negócio local, o Acha Cliente encontra ele pra você.</p>
          </div>
          <div className="audience">
            {AUDIENCE.map(([Icon, title, text]) => (
              <div key={title}><span className="ai"><Icon size={19} /></span><b>{title}</b><span>{text}</span></div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt" id="perguntas">
        <div className="container">
          <div className="section-head"><h2>Perguntas rápidas.</h2></div>
          <Faq items={FAQ} />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta-band">
            <h2>Seu próximo cliente pode ser hoje.</h2>
            <p>As empresas da sua região já estão no mapa. Falta alguém chamar. Que seja você.</p>
            <Link to="/criar-conta" className="btn btn-dark btn-lg">Criar conta grátis</Link>
            <div className="trust">
              <span><Lock size={14} />Conexão segura</span>
              <span><ShieldCheck size={14} />LGPD</span>
              <span><MailX size={14} />Descadastro em todo e-mail</span>
              <span><MessageCircle size={14} />Sem disparo em massa</span>
            </div>
          </div>
        </div>
      </section>

      <PublicFooter />
    </>
  );
}
