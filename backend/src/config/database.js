require('dotenv').config();
const { Sequelize } = require('sequelize');

const options = {
  dialect: 'postgres',
  // Import explícito para o bundler da Vercel incluir o driver.
  dialectModule: require('pg'),
  logging: false,
  dialectOptions: process.env.DB_SSL === 'true' ? { ssl: { require: true, rejectUnauthorized: false } } : {},
  pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
};

// Aceita a connection string do Supabase ou as variáveis separadas.
const sequelize = process.env.DATABASE_URL
  ? new Sequelize(process.env.DATABASE_URL, options)
  : new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD, {
    ...options,
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
  });

module.exports = sequelize;
