require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { pool } = require('../config/database');
const movies = require('../data/sampleMovies');

async function main() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8'));
    let added = 0;
    for (const movie of movies) {
      const result = await client.query(
        `INSERT INTO movies ("_id", title, genre, duration, "mediaType", description, "posterUrl", "backdropUrl", status, "isTrending")
         SELECT gen_random_uuid()::text, $1, $2, $3, $4, $5, $6, $7, $8, $9
         WHERE NOT EXISTS (
           SELECT 1 FROM movies WHERE lower(title) = lower($1) AND "mediaType" = $4
         )`,
        [movie.title, movie.genre, movie.duration, movie.mediaType, movie.description,
          movie.posterUrl, movie.backdropUrl || null, movie.status, movie.isTrending]
      );
      added += result.rowCount;
    }
    await client.query('COMMIT');
    console.log(`Sample catalog ready: ${added} added, ${movies.length - added} already present.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`Could not seed sample movies: ${error.message}`);
  process.exitCode = 1;
});
