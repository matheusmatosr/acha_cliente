const bcrypt = require('bcryptjs');
const { sequelize, User, Account } = require('../models');
const { createAccount } = require('../services/accounts');

// Acrescenta colunas novas dos models em tabelas que já existiam.
const addMissingColumns = async () => {
  const qi = sequelize.getQueryInterface();
  for (const model of Object.values(sequelize.models)) {
    const table = model.getTableName();
    const existing = await qi.describeTable(table);
    for (const [name, attr] of Object.entries(model.getAttributes())) {
      if (!existing[attr.field || name]) await qi.addColumn(table, attr.field || name, { type: attr.type, allowNull: attr.allowNull !== false || attr.defaultValue !== undefined, defaultValue: attr.defaultValue });
    }
  }
};

// Cria as tabelas que faltam e garante o administrador do .env.
module.exports = async function setupDatabase() {
  await sequelize.sync();
  await addMissingColumns();

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    let admin = await User.findOne({ where: { email } });
    // ADMIN_EMAIL mudou: renomeia o admin existente em vez de criar outro (mantém os dados).
    if (!admin) {
      admin = await User.findOne({ where: { isAdmin: true }, order: [['id', 'ASC']] });
      if (admin) await admin.update({ email });
    }
    if (!admin) {
      ({ user: admin } = await createAccount({
        name: process.env.ADMIN_NAME || 'Administrador', email, password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10), accountName: 'Administração',
      }));
    }
    // Conta do admin sempre no maior plano.
    await Account.update({ plan: 'equipe', planExpiresAt: new Date('2099-12-31'), status: 'ativo' }, { where: { id: admin.accountId } });
    // ADMIN_PASSWORD só vale na criação; depois a senha é a definida no perfil.
    if (!admin.isAdmin) await admin.update({ isAdmin: true });
  }
};
