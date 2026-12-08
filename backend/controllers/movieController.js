const { query } = require('../config/database');

const MOVIE_COLUMNS = {
  title: 'title',
  genre: 'genre',
  duration: 'duration',
  mediaType: '"mediaType"',
  releaseDate: '"releaseDate"',
  description: 'description',
  posterUrl: '"posterUrl"',
  backdropUrl: '"backdropUrl"',
  streamUrl: '"streamUrl"',
  status: 'status',
  isTrending: '"isTrending"',
};
const ACTIVE = '"deletedAt" IS NULL';
const publicMovie = ({ streamUrl, ...movie }) => ({ ...movie, hasStream: Boolean(streamUrl) });
const validStreamUrl = (value) => {
  if (value == null || value === '') return true;
  if (typeof value !== 'string') return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

exports.getMovies = async (req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM movies WHERE ${ACTIVE} ORDER BY "createdAt" DESC`);
    res.json(rows.map(publicMovie));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMovie = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT * FROM movies WHERE "_id" = $1 AND ${ACTIVE}`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Movie not found' });
    res.json(publicMovie(rows[0]));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createMovie = async (req, res) => {
  try {
    const body = req.body || {};
    if (body.mediaType != null && !['movie', 'series'].includes(body.mediaType)) {
      return res.status(400).json({ message: 'Media type must be movie or series' });
    }
    if (!validStreamUrl(body.streamUrl)) {
      return res.status(400).json({ message: 'Playback URL must use HTTPS' });
    }
    if (body.mediaType === 'series' && body.streamUrl) {
      return res.status(400).json({ message: 'Movie playback is not available for TV series' });
    }
    const fields = Object.keys(MOVIE_COLUMNS).filter((key) =>
      Object.prototype.hasOwnProperty.call(body, key)
    );
    if (!['title', 'genre', 'duration'].every((key) => fields.includes(key))) {
      return res.status(400).json({ message: 'Title, genre, and duration are required' });
    }
    const columns = fields.map((key) => MOVIE_COLUMNS[key]);
    const values = fields.map((key) => body[key]);
    const placeholders = values.map((_, i) => `$${i + 1}`);
    const { rows } = await query(
      `INSERT INTO movies ("_id", ${columns.join(', ')})
       VALUES (gen_random_uuid()::text, ${placeholders.join(', ')})
       RETURNING *`,
      values
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.updateMovie = async (req, res) => {
  try {
    if (req.body?.mediaType != null && !['movie', 'series'].includes(req.body.mediaType)) {
      return res.status(400).json({ message: 'Media type must be movie or series' });
    }
    if (!validStreamUrl(req.body?.streamUrl)) {
      return res.status(400).json({ message: 'Playback URL must use HTTPS' });
    }
    if (req.body?.mediaType === 'series') {
      const { rowCount } = await query(
        'SELECT 1 FROM showtimes WHERE movie = $1 LIMIT 1',
        [req.params.id]
      );
      if (rowCount) {
        return res.status(400).json({
          message: 'Remove the movie’s showtimes before changing it to a TV series',
        });
      }
    }
    const fields = Object.keys(MOVIE_COLUMNS).filter((key) =>
      Object.prototype.hasOwnProperty.call(req.body || {}, key)
    );
    if (!fields.length) {
      const { rows } = await query(
        `SELECT * FROM movies WHERE "_id" = $1 AND ${ACTIVE}`,
        [req.params.id]
      );
      if (!rows[0]) return res.status(404).json({ message: 'Movie not found' });
      return res.json(publicMovie(rows[0]));
    }

    const values = fields.map((key) => req.body[key]);
    values.push(req.params.id);
    const sets = fields.map((key, i) => `${MOVIE_COLUMNS[key]} = $${i + 1}`);
    const { rows } = await query(
      `UPDATE movies SET ${sets.join(', ')}, "updatedAt" = now()
       WHERE "_id" = $${values.length} AND ${ACTIVE}
       RETURNING *`,
      values
    );
    if (!rows[0]) return res.status(404).json({ message: 'Movie not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.deleteMovie = async (req, res) => {
  try {
    const { rows } = await query(
      `UPDATE movies SET "deletedAt" = now(), "updatedAt" = now()
       WHERE "_id" = $1 AND ${ACTIVE} RETURNING "_id"`,
      [req.params.id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Movie not found' });
    res.json({ message: 'Movie archived (removed from catalog)', id: rows[0]._id });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getTrendingMovies = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT * FROM movies WHERE "isTrending" = true AND ${ACTIVE} ORDER BY "createdAt" DESC`
    );
    res.json(rows.map(publicMovie));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMoviesByStatus = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT * FROM movies WHERE status = $1 AND ${ACTIVE} ORDER BY "createdAt" DESC`,
      [req.params.status]
    );
    res.json(rows.map(publicMovie));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getPlayback = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT "streamUrl" FROM movies WHERE "_id" = $1 AND ${ACTIVE} AND "mediaType" = 'movie'`,
      [req.params.id]
    );
    if (!rows[0]?.streamUrl) return res.status(404).json({ message: 'Playback is not available for this movie' });
    res.json({ streamUrl: rows[0].streamUrl });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
