const { sequelize, Account, User, Setting, Template, Lead, LeadEvent, Search, Campaign, Recipient, Unsubscribe } = require('../models');

const DEFAULT_OFFER = 'soluções para pequenos negócios';

const DEFAULT_TEMPLATES = [
  {
    name: 'Apresentação curta', channel: 'email', subject: 'Proposta rápida para o seu negócio',
    body: `Olá, pessoal da {nome}, tudo bem?

Meu nome é {meu_nome}, da {minha_empresa}. Trabalho com {minha_oferta} e encontrei vocês pesquisando {nicho} em {cidade}.

Tenho uma ideia simples que pode ajudar no dia a dia de vocês. Posso explicar em poucas linhas por aqui mesmo?

Obrigado pela atenção,
{meu_nome}`,
  },
  {
    name: 'Lembrete gentil', channel: 'email', subject: 'Re: Proposta rápida para o seu negócio',
    body: `Oi! Escrevo de novo só para não deixar a mensagem anterior se perder na caixa de entrada.

Se fizer sentido para a {nome}, me responda com um "pode mandar" que envio os detalhes. Se não for o momento, tudo bem também.

{meu_nome}`,
  },
  {
    name: 'Primeira mensagem no WhatsApp', channel: 'whatsapp', subject: null,
    body: 'Oi! Aqui é {meu_nome}, da {minha_empresa}. Vi a {nome} em {cidade} e trabalho com {minha_oferta}. Posso te mandar uma ideia rápida por aqui?',
  },
];

// Cria a conta, o dono, as configurações e os modelos iniciais.
exports.createAccount = async ({ name, email, password, googleId, accountName, status = 'ativo' }) => sequelize.transaction(async (transaction) => {
  const account = await Account.create({ name: accountName || name, plan: 'free', status }, { transaction });
  const user = await User.create({ accountId: account.id, name, email, password, googleId, role: 'owner' }, { transaction });
  await Setting.create({ accountId: account.id, senderName: name, offerDescription: DEFAULT_OFFER }, { transaction });
  await Template.bulkCreate(DEFAULT_TEMPLATES.map((t) => ({ ...t, accountId: account.id })), { transaction });
  return { account, user };
});

// Apaga a conta e todos os dados dela.
exports.deleteAccountData = async (accountId) => sequelize.transaction(async (transaction) => {
  const where = { accountId };
  for (const M of [Recipient, Campaign, LeadEvent, Lead, Search, Template, Unsubscribe, Setting, User]) await M.destroy({ where, transaction });
  await Account.destroy({ where: { id: accountId }, transaction });
});

// Mensagem para contas sem acesso (null = pode entrar).
exports.accessError = (user, account) => {
  if (user.isAdmin || !account || account.status === 'ativo') return null;
  return account.status === 'bloqueado'
    ? 'Seu acesso está bloqueado. Fale com o administrador.'
    : 'Seu cadastro foi recebido e está aguardando liberação. Assim que for liberado, é só entrar com seu e-mail e senha.';
};
