const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { Pool } = require('pg');

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('Missing DATABASE_URL in backend/.env');
  }
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
  });
  try {
    const { rows } = await pool.query(
      `SELECT lower(btrim(email)) AS key, count(*)::integer AS count,
              json_agg(json_build_object(
                '_id', "_id", 'email', email, 'name', name, 'role', role, 'createdAt', "createdAt"
              ) ORDER BY "createdAt") AS users
       FROM users
       GROUP BY lower(btrim(email))
       HAVING count(*) > 1 AND lower(btrim(email)) <> ''
       ORDER BY count(*) DESC`
    );
    if (!rows.length) {
      console.log('No case-only duplicate emails found.');
      return;
    }
    console.log(`Found ${rows.length} normalized email key(s) with duplicate users:\n`);
    for (const group of rows) {
      console.log(`Key: "${group.key}" (${group.count} accounts)`);
      for (const user of group.users) {
        console.log(`  id=${user._id} email="${user.email}" name="${user.name}" role=${user.role}`);
      }
    }
    console.log('Resolve duplicate addresses manually before importing MongoDB records.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
