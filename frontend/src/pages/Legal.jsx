import { PublicHeader, PublicFooter } from '../components/PublicLayout';

const TERMS = (
  <>
    <h1>Termos de Uso</h1>
    <p className="muted">Última atualização: dezembro de 2026.</p>
    <p>Ao criar uma conta no Acha Cliente você concorda com estes termos. Leia com atenção.</p>
    <h2>1. O que é o serviço</h2>
    <p>O Acha Cliente é um software de prospecção que localiza empresas a partir de informações públicas disponíveis em serviços de mapas, organiza esses contatos em um funil e ajuda você a abordá-los por e-mail e WhatsApp.</p>
    <h2>2. Uso responsável</h2>
    <ul>
      <li>Você é responsável pelas mensagens que envia e deve usá-las apenas para ofertas legítimas entre empresas (B2B).</li>
      <li>Todo e-mail enviado pelo sistema inclui a identificação do remetente e um link de descadastro. Você não deve remover, ocultar ou contornar esses mecanismos.</li>
      <li>É proibido usar o serviço para spam, fraude, phishing, conteúdo ilegal ou para contatar pessoas físicas sem base legal.</li>
      <li>O WhatsApp é aberto manualmente, uma conversa por vez. Não oferecemos e é proibido tentar automatizar disparos em massa.</li>
      <li>Você deve respeitar os limites do seu provedor de e-mail e os termos de uso dos serviços de terceiros.</li>
    </ul>
    <h2>3. Planos e pagamento</h2>
    <p>Os planos são pagos por período (30 dias ou 12 meses) e não renovam automaticamente. Cada plano tem cotas de uso, como buscas por mês e e-mails por dia; a cota de buscas renova no início de cada mês e não acumula. Sem renovação, a conta volta ao plano grátis, mantendo seus dados.</p>
    <h2>4. Dados de terceiros</h2>
    <p>As informações das empresas vêm de fontes públicas e podem estar desatualizadas. Não garantimos a exatidão dos dados nem resultados comerciais.</p>
    <h2>5. Suspensão</h2>
    <p>Podemos suspender contas que violem estes termos, gerem reclamações de abuso ou coloquem em risco a reputação do serviço.</p>
    <h2>6. Contato</h2>
    <p>Dúvidas sobre estes termos podem ser enviadas pelo e-mail de suporte informado no site.</p>
  </>
);

const PRIVACY = (
  <>
    <h1>Política de Privacidade</h1>
    <p className="muted">Última atualização: dezembro de 2026.</p>
    <p>Esta política explica como tratamos dados pessoais, em conformidade com a Lei Geral de Proteção de Dados (Lei 13.709/2018).</p>
    <h2>1. Dados dos usuários</h2>
    <p>Coletamos nome, e-mail e, se você usar o login com Google, o identificador da sua conta Google. Guardamos as configurações de envio de e-mail; a senha SMTP fica criptografada e nunca é exibida.</p>
    <h2>2. Dados das empresas prospectadas</h2>
    <p>Tratamos informações comerciais públicas (nome fantasia, endereço, telefone comercial, site, e-mail de contato publicado) com base no legítimo interesse de prospecção entre empresas. Qualquer empresa pode pedir a remoção pela página <a href="/remover-meu-negocio">Remover meu negócio</a>.</p>
    <h2>3. Para que usamos</h2>
    <ul><li>Prestar o serviço contratado.</li><li>Processar pagamentos (via Stripe; não armazenamos dados de cartão).</li><li>Gerar rascunhos com IA, quando você usa esse recurso: o texto que você escreve sobre a sua oferta é enviado à Anthropic, provedora do modelo, só para criar o rascunho.</li><li>Garantir a segurança e prevenir abusos.</li></ul>
    <h2>4. Compartilhamento</h2>
    <p>Não vendemos dados. Compartilhamos apenas com fornecedores necessários ao funcionamento (hospedagem, banco de dados, pagamentos e provedores de mapas).</p>
    <h2>5. Seus direitos</h2>
    <p>Você pode acessar, corrigir, exportar e excluir seus dados a qualquer momento em <b>Configurações</b> dentro do painel.</p>
    <h2>6. Descadastro</h2>
    <p>Quem recebe um e-mail enviado pelo sistema pode sair da lista com um clique; o endereço passa a ser bloqueado para a conta remetente.</p>
  </>
);

export default function Legal({ kind }) {
  return (
    <>
      <PublicHeader />
      <article className="legal">{kind === 'termos' ? TERMS : PRIVACY}</article>
      <PublicFooter />
    </>
  );
}
