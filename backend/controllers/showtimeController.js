const { query } = require('../config/database');
const {
  withComputedAvailableOne,
  withComputedAvailableMany,
} = require('../utils/showtimeAvailability');

const SHOWTIME_COLUMNS = {
  movie: 'movie',
  date: 'date',
  time: 'time',
  screenNumber: '"screenNumber"',
  availableSeats: '"availableSeats"',
  totalSeats: '"totalSeats"',
};
const SHOWTIME_SELECT = `SELECT s.*, jsonb_build_object(
  '_id', m."_id", 'title', m.title, 'genre', m.genre, 'duration', m.duration,
  'posterUrl', m."posterUrl", 'status', m.status
) AS movie FROM showtimes s JOIN movies m ON m."_id" = s.movie`;

async function listWithMovie(where = '', params = []) {
  const { rows } = await query(
    `${SHOWTIME_SELECT} ${where} ORDER BY s.date, s.time`,
    params
  );
  return withComputedAvailableMany(rows);
}

exports.getShowtimes = async (req, res) => {
  try {
    res.json(await listWithMovie());
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getShowtime = async (req, res) => {
  try {
    const { rows } = await query(`${SHOWTIME_SELECT} WHERE s."_id" = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Showtime not found' });
    res.json(await withComputedAvailableOne(rows[0]));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getShowtimesByMovie = async (req, res) => {
  try {
    res.json(await listWithMovie('WHERE s.movie = $1', [req.params.movieId]));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getShowtimesByDate = async (req, res) => {
  try {
    const raw = String(req.params.date || '').trim();
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return res.status(400).json({ message: 'Invalid date; use YYYY-MM-DD' });
    const start = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    if (
      start.getUTCFullYear() !== Number(match[1]) ||
      start.getUTCMonth() !== Number(match[2]) - 1 ||
      start.getUTCDate() !== Number(match[3])
    ) {
      return res.status(400).json({ message: 'Invalid date; use YYYY-MM-DD' });
    }
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    res.json(await listWithMovie('WHERE s.date >= $1 AND s.date < $2', [start, end]));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createShowtime = async (req, res) => {
  try {
    const body = req.body || {};
    const { rows: movieRows } = await query(
      `SELECT "mediaType" FROM movies WHERE "_id" = $1 AND "deletedAt" IS NULL`,
      [body.movie]
    );
    if (!movieRows.length) {
      return res.status(400).json({ message: 'Movie not found or removed from catalog' });
    }
    if (movieRows[0].mediaType === 'series') {
      return res.status(400).json({ message: 'TV series entries cannot have cinema showtimes' });
    }
    const fields = Object.keys(SHOWTIME_COLUMNS).filter((key) =>
      Object.prototype.hasOwnProperty.call(body, key)
    );
    if (!Object.keys(SHOWTIME_COLUMNS).every((key) => fields.includes(key))) {
      return res.status(400).json({ message: 'All showtime fields are required' });
    }
    const values = fields.map((key) => body[key]);
    const columns = fields.map((key) => SHOWTIME_COLUMNS[key]);
    const placeholders = values.map((_, i) => `$${i + 1}`);
    const { rows } = await query(
      `INSERT INTO showtimes ("_id", ${columns.join(', ')})
       VALUES (gen_random_uuid()::text, ${placeholders.join(', ')})
       RETURNING *`,
      values
    );
    const showtime = rows[0];
    showtime.movie = (await query(`SELECT * FROM movies WHERE "_id" = $1`, [showtime.movie])).rows[0];
    res.status(201).json(await withComputedAvailableOne(showtime));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.updateShowtime = async (req, res) => {
  try {
    const body = req.body || {};
    if (body.movie) {
      const { rows } = await query(
        `SELECT "mediaType" FROM movies WHERE "_id" = $1 AND "deletedAt" IS NULL`,
        [body.movie]
      );
      if (!rows.length) {
        return res.status(400).json({ message: 'Movie not found or removed from catalog' });
      }
      if (rows[0].mediaType === 'series') {
        return res.status(400).json({ message: 'TV series entries cannot have cinema showtimes' });
      }
    }

    const fields = Object.keys(SHOWTIME_COLUMNS).filter((key) =>
      Object.prototype.hasOwnProperty.call(body, key)
    );
    const values = fields.map((key) => body[key]);
    values.push(req.params.id);
    const sets = fields.map((key, i) => `${SHOWTIME_COLUMNS[key]} = $${i + 1}`);
    if (!sets.length) {
      const { rows } = await query(`${SHOWTIME_SELECT} WHERE s."_id" = $1`, [req.params.id]);
      if (!rows[0]) return res.status(404).json({ message: 'Showtime not found' });
      return res.json(await withComputedAvailableOne(rows[0]));
    }
    const { rows } = await query(
      `UPDATE showtimes SET ${sets.join(', ')}, "updatedAt" = now()
       WHERE "_id" = $${values.length} RETURNING *`,
      values
    );
    if (!rows[0]) return res.status(404).json({ message: 'Showtime not found' });
    const showtime = rows[0];
    showtime.movie = (await query(`SELECT * FROM movies WHERE "_id" = $1`, [showtime.movie])).rows[0];
    res.json(await withComputedAvailableOne(showtime));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

function utcYmd(date) {
  return new Date(date).toISOString().slice(0, 10);
}

exports.deleteShowtime = async (req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM showtimes WHERE "_id" = $1`, [req.params.id]);
    const showtime = rows[0];
    if (!showtime) return res.status(404).json({ message: 'Showtime not found' });
    if (utcYmd(showtime.date) < utcYmd(new Date())) {
      return res.status(400).json({
        message: 'Cannot delete showtimes for dates that have already passed.',
      });
    }
    await query(`DELETE FROM showtimes WHERE "_id" = $1`, [req.params.id]);
    res.json({ message: 'Showtime deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
