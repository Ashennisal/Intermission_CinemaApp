const { Pool, types } = require('pg');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required. Set it in backend/.env.');
}
if (/YOUR_PASSWORD|YOUR_PROJECT_REF/.test(process.env.DATABASE_URL)) {
  throw new Error('Replace the Supabase placeholders in backend/.env before starting the API.');
}

types.setTypeParser(1700, (value) => Number(value));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
};
