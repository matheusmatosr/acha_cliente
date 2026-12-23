const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Conta (empresa/assinante): todos os dados pertencem a uma conta.
const Account = sequelize.define('Account', {
  name: { type: DataTypes.STRING, allowNull: false },
  plan: { type: DataTypes.STRING, allowNull: false, defaultValue: 'free' },
  billingCycle: DataTypes.STRING, // mensal | anual
  planExpiresAt: DataTypes.DATE,
  searchesUsed: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  searchesPeriod: DataTypes.STRING, // AAAA-MM do contador de buscas
  status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'ativo' }, // pendente | ativo | bloqueado
});

const User = sequelize.define('User', {
  accountId: { type: DataTypes.INTEGER, allowNull: false },
  name: { type: DataTypes.STRING, allowNull: false },
  email: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: DataTypes.STRING,
  googleId: DataTypes.STRING,
  role: { type: DataTypes.STRING, allowNull: false, defaultValue: 'owner' }, // owner | member
  isAdmin: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  lastLoginAt: DataTypes.DATE,
});

const Setting = sequelize.define('Setting', {
  accountId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  offer: { type: DataTypes.STRING, defaultValue: 'outro' }, // site | ia | marketing | sistema | outro
  offerDescription: DataTypes.TEXT,
  senderName: DataTypes.STRING,
  senderEmail: DataTypes.STRING,
  replyTo: DataTypes.STRING,
  smtpHost: DataTypes.STRING,
  smtpPort: DataTypes.INTEGER,
  smtpSecure: { type: DataTypes.BOOLEAN, defaultValue: false },
  smtpUser: DataTypes.STRING,
  smtpPass: DataTypes.TEXT, // criptografada
  signature: DataTypes.TEXT,
  companyInfo: DataTypes.TEXT, // rodapé dos e-mails (identificação do remetente)
  intervalSeconds: { type: DataTypes.INTEGER, defaultValue: 120 },
  dailyLimit: { type: DataTypes.INTEGER, defaultValue: 100 },
  businessHoursOnly: { type: DataTypes.BOOLEAN, defaultValue: true },
});

const Search = sequelize.define('Search', {
  accountId: { type: DataTypes.INTEGER, allowNull: false },
  userId: DataTypes.INTEGER,
  name: DataTypes.STRING,
  label: DataTypes.STRING,
  lat: { type: DataTypes.DOUBLE, allowNull: false },
  lng: { type: DataTypes.DOUBLE, allowNull: false },
  radiusKm: { type: DataTypes.FLOAT, allowNull: false },
  niche: DataTypes.STRING,
  nicheLabel: DataTypes.STRING,
  term: DataTypes.STRING,
  source: DataTypes.STRING,
  resultsCount: { type: DataTypes.INTEGER, defaultValue: 0 },
  newCount: { type: DataTypes.INTEGER, defaultValue: 0 },
  saved: { type: DataTypes.BOOLEAN, defaultValue: false },
  auto: { type: DataTypes.STRING, defaultValue: 'none' }, // none | weekly | daily
  lastRunAt: DataTypes.DATE,
});

const Lead = sequelize.define('Lead', {
  accountId: { type: DataTypes.INTEGER, allowNull: false },
  searchId: DataTypes.INTEGER,
  assignedUserId: DataTypes.INTEGER,
  source: { type: DataTypes.STRING, allowNull: false },
  externalId: { type: DataTypes.STRING, allowNull: false },
  name: { type: DataTypes.STRING, allowNull: false },
  category: DataTypes.STRING,
  niche: DataTypes.STRING,
  address: DataTypes.STRING,
  district: DataTypes.STRING,
  city: DataTypes.STRING,
  lat: DataTypes.DOUBLE,
  lng: DataTypes.DOUBLE,
  distanceKm: DataTypes.FLOAT,
  phone: DataTypes.STRING,
  whatsapp: DataTypes.STRING,
  website: DataTypes.STRING,
  instagram: DataTypes.STRING,
  email: DataTypes.STRING,
  emailSource: DataTypes.STRING,
  emailCheckedAt: DataTypes.DATE,
  mapsUrl: DataTypes.STRING(1000),
  rating: DataTypes.FLOAT,
  reviews: DataTypes.INTEGER,
  hasWebsite: { type: DataTypes.BOOLEAN, defaultValue: false },
  reason: DataTypes.TEXT,
  score: { type: DataTypes.INTEGER, defaultValue: 0 },
  status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'novo' },
  notes: DataTypes.TEXT,
  value: DataTypes.DECIMAL(12, 2),
  isNew: { type: DataTypes.BOOLEAN, defaultValue: false }, // achado por busca agendada
  emailStatus: DataTypes.STRING, // ok | sem_mx (domínio não recebe e-mail)
  lastContactAt: DataTypes.DATE,
  closedAt: DataTypes.DATE,
}, {
  indexes: [
    { unique: true, fields: ['accountId', 'source', 'externalId'] },
    { fields: ['accountId', 'status'] },
  ],
});

const LeadEvent = sequelize.define('LeadEvent', {
  accountId: { type: DataTypes.INTEGER, allowNull: false },
  leadId: { type: DataTypes.INTEGER, allowNull: false },
  userId: DataTypes.INTEGER,
  type: { type: DataTypes.STRING, allowNull: false }, // status | email | whatsapp | note
  description: DataTypes.TEXT,
  meta: DataTypes.JSON,
}, { updatedAt: false, indexes: [{ fields: ['accountId', 'createdAt'] }, { fields: ['leadId'] }] });

const Template = sequelize.define('Template', {
  accountId: { type: DataTypes.INTEGER, allowNull: false },
  name: { type: DataTypes.STRING, allowNull: false },
  channel: { type: DataTypes.STRING, allowNull: false, defaultValue: 'email' }, // email | whatsapp
  subject: DataTypes.STRING,
  body: { type: DataTypes.TEXT, allowNull: false },
});

const Campaign = sequelize.define('Campaign', {
  accountId: { type: DataTypes.INTEGER, allowNull: false },
  userId: DataTypes.INTEGER,
  name: { type: DataTypes.STRING, allowNull: false },
  templateId: { type: DataTypes.INTEGER, allowNull: false },
  followupTemplateId: DataTypes.INTEGER,
  followupDays: DataTypes.INTEGER,
  status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'rascunho' }, // rascunho | ativa | pausada | concluida
  intervalSeconds: { type: DataTypes.INTEGER, defaultValue: 120 },
  dailyLimit: { type: DataTypes.INTEGER, defaultValue: 100 },
  businessHoursOnly: { type: DataTypes.BOOLEAN, defaultValue: true },
  filters: DataTypes.JSON,
  lastSentAt: DataTypes.DATE,
  lastError: DataTypes.TEXT,
});

const Recipient = sequelize.define('Recipient', {
  accountId: { type: DataTypes.INTEGER, allowNull: false },
  campaignId: { type: DataTypes.INTEGER, allowNull: false },
  leadId: { type: DataTypes.INTEGER, allowNull: false },
  email: { type: DataTypes.STRING, allowNull: false },
  step: { type: DataTypes.INTEGER, defaultValue: 1 }, // 1 = principal, 2 = follow-up
  status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'pendente' }, // pendente | enviado | falhou | ignorado
  token: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, unique: true },
  scheduledFor: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
  sentAt: DataTypes.DATE,
  error: DataTypes.TEXT,
}, { indexes: [{ fields: ['campaignId', 'status'] }, { fields: ['accountId', 'sentAt'] }] });

const Unsubscribe = sequelize.define('Unsubscribe', {
  accountId: { type: DataTypes.INTEGER, allowNull: false },
  email: { type: DataTypes.STRING, allowNull: false },
}, { indexes: [{ unique: true, fields: ['accountId', 'email'] }] });

// Pedidos de "remover meu negócio": excluídos de todas as buscas.
const OptOut = sequelize.define('OptOut', {
  name: DataTypes.STRING,
  phone: DataTypes.STRING,
  email: DataTypes.STRING,
  website: DataTypes.STRING,
  city: DataTypes.STRING,
  message: DataTypes.TEXT,
});

// Apagar um lead apaga o histórico e os envios dele; autores viram nulos.
Account.hasMany(User, { foreignKey: 'accountId', onDelete: 'CASCADE' });
User.belongsTo(Account, { foreignKey: 'accountId', onDelete: 'CASCADE' });
Lead.hasMany(LeadEvent, { foreignKey: 'leadId', as: 'events', onDelete: 'CASCADE' });
LeadEvent.belongsTo(User, { foreignKey: 'userId', onDelete: 'SET NULL' });
Campaign.belongsTo(Template, { foreignKey: 'templateId', as: 'template', constraints: false });
Campaign.belongsTo(Template, { foreignKey: 'followupTemplateId', as: 'followupTemplate', constraints: false });
Campaign.hasMany(Recipient, { foreignKey: 'campaignId', as: 'recipients', onDelete: 'CASCADE' });
Recipient.belongsTo(Lead, { foreignKey: 'leadId', onDelete: 'CASCADE' });
Recipient.belongsTo(Campaign, { foreignKey: 'campaignId', onDelete: 'CASCADE' });

module.exports = {
  sequelize, Account, User, Setting, Search, Lead, LeadEvent, Template, Campaign, Recipient, Unsubscribe, OptOut,
};
