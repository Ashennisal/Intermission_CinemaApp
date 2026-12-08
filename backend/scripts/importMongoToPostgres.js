const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { MongoClient } = require('mongodb');
const { Pool } = require('pg');

function id(value) {
  return value == null ? null : String(value);
}

function timestamp(value) {
  return value ? new Date(value) : new Date();
}

async function insertRows(client, table, columns, rows, valuesForRow) {
  for (const row of rows) {
    const values = valuesForRow(row);
    const placeholders = values.map((_, index) => `$${index + 1}`);
    await client.query(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`,
      values
    );
  }
}

async function main() {
  if (!process.env.MONGO_URI) {
    throw new Error('Set MONGO_URI in backend/.env to the existing MongoDB connection string.');
  }
  if (!process.env.DATABASE_URL) {
    throw new Error('Set DATABASE_URL in backend/.env to the new Supabase PostgreSQL connection string.');
  }
  if (/YOUR_PASSWORD|YOUR_PROJECT_REF/.test(process.env.DATABASE_URL)) {
    throw new Error('Replace the Supabase placeholders in backend/.env before importing.');
  }

  const mongo = new MongoClient(process.env.MONGO_URI);
  const postgres = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
  });

  try {
    await mongo.connect();
    const schema = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
    await postgres.query(schema);
    const source = mongo.db();
    const data = {};
    for (const collection of ['users', 'movies', 'showtimes', 'bookings', 'feedbacks', 'suggestions']) {
      data[collection] = await source.collection(collection).find({}).toArray();
    }
    const sourceRecordCount = Object.values(data).reduce((total, records) => total + records.length, 0);
    if (sourceRecordCount === 0) {
      throw new Error('The MongoDB source collections are empty; refusing to import no records.');
    }
    const emailCounts = new Map();
    for (const user of data.users) {
      const email = String(user.email || '').trim().toLowerCase();
      if (email) emailCounts.set(email, (emailCounts.get(email) || 0) + 1);
    }
    const duplicateEmails = [...emailCounts].filter(([, count]) => count > 1).map(([email]) => email);
    if (duplicateEmails.length) {
      throw new Error(
        `MongoDB contains duplicate normalized emails (${duplicateEmails.join(', ')}). Resolve them before importing.`
      );
    }

    const client = await postgres.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query(
        `SELECT (SELECT count(*) FROM users)
          + (SELECT count(*) FROM movies)
          + (SELECT count(*) FROM showtimes)
          + (SELECT count(*) FROM bookings)
          + (SELECT count(*) FROM feedbacks)
          + (SELECT count(*) FROM suggestions) AS count`
      );
      if (Number(rows[0].count) > 0) {
        if (!process.argv.includes('--replace-seed-admin')) {
          throw new Error(
            'PostgreSQL contains records. If the only record is the development seed admin, rerun with --replace-seed-admin.'
          );
        }

        const { rows: seedRows } = await client.query(
          `SELECT "_id" FROM users
           WHERE role = 'admin' AND lower(btrim(email)) = 'admin@cinema.local'`
        );
        if (Number(rows[0].count) !== 1 || seedRows.length !== 1) {
          throw new Error(
            'Refusing to replace existing data: the development seed admin must be the sole row across all application tables.'
          );
        }
        await client.query(`DELETE FROM users WHERE "_id" = $1`, [seedRows[0]._id]);
      }

      await insertRows(client, 'users',
        ['"_id"', 'name', 'email', 'password', 'role', '"createdAt"', '"updatedAt"'],
        data.users,
        (u) => [id(u._id), u.name, u.email, u.password,
          u.role || 'user', timestamp(u.createdAt), timestamp(u.updatedAt)]);
      await insertRows(client, 'movies',
        ['"_id"', 'title', 'genre', 'duration', '"releaseDate"', 'description', '"posterUrl"',
          'status', '"isTrending"', '"deletedAt"', '"createdAt"', '"updatedAt"'],
        data.movies,
        (m) => [id(m._id), m.title, m.genre, m.duration, m.releaseDate || null,
          m.description || null, m.posterUrl || null, m.status || 'Coming Soon',
          Boolean(m.isTrending), m.deletedAt || null, timestamp(m.createdAt), timestamp(m.updatedAt)]);
      await insertRows(client, 'showtimes',
        ['"_id"', 'movie', 'date', 'time', '"screenNumber"', '"availableSeats"', '"totalSeats"',
          '"createdAt"', '"updatedAt"'],
        data.showtimes,
        (s) => [id(s._id), id(s.movie), s.date, s.time, s.screenNumber, s.availableSeats,
          s.totalSeats, timestamp(s.createdAt), timestamp(s.updatedAt)]);
      await insertRows(client, 'bookings',
        ['"_id"', '"user"', 'showtime', 'seats', '"totalPrice"', 'status', '"movieRef"',
          '"movieTitle"', '"moviePosterUrl"', '"movieDuration"', '"createdAt"', '"updatedAt"'],
        data.bookings,
        (b) => [id(b._id), id(b.user), id(b.showtime), b.seats || [], b.totalPrice,
          b.status || 'confirmed', id(b.movieRef), b.movieTitle || null, b.moviePosterUrl || null,
          b.movieDuration || null, timestamp(b.createdAt), timestamp(b.updatedAt)]);
      await insertRows(client, 'feedbacks',
        ['"_id"', '"user"', 'movie', 'rating', 'comment', '"adminReply"', '"createdAt"', '"updatedAt"'],
        data.feedbacks,
        (f) => {
          const reply = f.adminReply || {};
          return [id(f._id), id(f.user), id(f.movie), f.rating, f.comment || null,
            JSON.stringify({
              ...reply,
              repliedBy: id(reply.repliedBy),
              repliedAt: reply.repliedAt || null,
            }), timestamp(f.createdAt), timestamp(f.updatedAt)];
        });
      await insertRows(client, 'suggestions',
        ['"_id"', '"user"', '"movieTitle"', 'description', 'votes', '"votedBy"', 'status',
          '"createdAt"', '"updatedAt"'],
        data.suggestions,
        (s) => [id(s._id), id(s.user), s.movieTitle, s.description || null, s.votes || 0,
          (s.votedBy || []).map(id), s.status || 'pending', timestamp(s.createdAt), timestamp(s.updatedAt)]);

      await client.query('COMMIT');
      console.log('MongoDB records imported into Supabase PostgreSQL:');
      for (const [collection, records] of Object.entries(data)) {
        console.log(`  ${collection}: ${records.length}`);
      }
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } finally {
    await mongo.close();
    await postgres.end();
  }
}

main().catch((err) => {
  console.error('MongoDB import failed:', err.message);
  process.exitCode = 1;
});
