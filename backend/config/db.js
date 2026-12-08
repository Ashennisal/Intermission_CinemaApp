const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool } = require('./database');

async function ensureSeedAdmin() {
  const { rows } = await pool.query(`SELECT 1 FROM users WHERE role = 'admin' LIMIT 1`);
  if (rows.length) return;

  const isProd = process.env.NODE_ENV === 'production';
  const email = (
    process.env.SEED_ADMIN_EMAIL || (!isProd ? 'admin@cinema.local' : '')
  ).trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || (!isProd ? 'admin123' : '');
  const name = (process.env.SEED_ADMIN_NAME || 'Admin').trim() || 'Admin';

  if (!email || !password) {
    console.warn(
      '[seed] No admin users in the database. Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to create the first admin on startup.'
    );
    return;
  }
  if (password.length < 6) {
    console.warn('[seed] SEED_ADMIN_PASSWORD must be at least 6 characters. Skipping admin seed.');
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `INSERT INTO users ("_id", name, email, password, role)
     VALUES (gen_random_uuid()::text, $1, $2, $3, 'admin')
     ON CONFLICT DO NOTHING
     RETURNING "_id"`,
    [name, email, hashedPassword]
  );
  if (result.rowCount && isProd) {
    console.log(`[seed] Created first admin user (${email}).`);
  } else if (result.rowCount) {
    console.log(
      `[seed] Created first admin user (${email}). Dev defaults: change password after login or set SEED_ADMIN_* in .env.`
    );
  }
}

async function connectDB() {
  const schema = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
  await pool.query(schema);
  console.log('PostgreSQL connected and schema is ready');
  await ensureSeedAdmin();
}

module.exports = connectDB;
