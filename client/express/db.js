const mysql = require('mysql2');

const pool = mysql.createPool({
  host: process.env.DB_HOST || '151.247.196.66',
  user: process.env.DB_USER || 'admin',
  password: process.env.DB_PASSWORD || 'qweasdzxc',
  database: process.env.DB_NAME || 'AppMessage',
  port: process.env.DB_PORT || 3306,
  charset: 'utf8mb4',
  collation: 'utf8mb4_unicode_ci',
  waitForConnections: true,
  connectionLimit: 20,
  queueLimit: 50,
  enableKeepAlive: true,
  connectTimeout: 10000,
  acquireTimeout: 10000,
  ssl: process.env.DB_SSL === 'true' ? {
    rejectUnauthorized: false
  } : undefined
});

// Установляем charset для каждого соединения
pool.on('connection', (connection) => {
  connection.query('SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci', (err) => {
    if (err) {
      console.error('Ошибка установки charset:', err);
    }
  });
});

const promisePool = pool.promise();

module.exports = promisePool;