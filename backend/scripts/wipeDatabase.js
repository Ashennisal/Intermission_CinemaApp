const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Pool } = require('pg');

async function main() {
  if (!process.argv.includes('--yes')) {
    throw new Error('Refusing to wipe without --yes. Usage: npm run db:wipe -- --yes');
  }
  if (!process.env.DATABASE_URL) {
    throw new Error('Missing DATABASE_URL in backend/.env');
  }
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
  });
  try {
    await pool.query(
      'TRUNCATE TABLE feedbacks, bookings, showtimes, suggestions, movies, users RESTART IDENTITY CASCADE'
    );
    console.log('PostgreSQL application tables are empty.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
