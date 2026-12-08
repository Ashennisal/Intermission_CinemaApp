const { query } = require('../config/database');
const { isShowEnded } = require('../utils/showtimeTiming');

async function populateFeedback(rows, movieFields = '*', userFields = 'name, email') {
  const userIds = [...new Set(rows.map((item) => item.user).filter(Boolean))];
  const movieIds = [...new Set(rows.map((item) => item.movie).filter(Boolean))];
  const repliedByIds = [...new Set(rows.map((item) => item.adminReply?.repliedBy).filter(Boolean))];
  const users = userIds.length
    ? (await query(`SELECT "_id", ${userFields} FROM users WHERE "_id" = ANY($1::text[])`, [userIds])).rows
    : [];
  const movies = movieIds.length
    ? (await query(`SELECT ${movieFields} FROM movies WHERE "_id" = ANY($1::text[])`, [movieIds])).rows
    : [];
  const repliedUsers = repliedByIds.length
    ? (await query(
      `SELECT "_id", name, email FROM users WHERE "_id" = ANY($1::text[])`,
      [repliedByIds]
    )).rows
    : [];
  const userById = new Map(users.map((row) => [row._id, row]));
  const movieById = new Map(movies.map((row) => [row._id, row]));
  const repliedById = new Map(repliedUsers.map((row) => [row._id, row]));
  return rows.map((row) => ({
    ...row,
    user: userById.get(row.user) || row.user,
    movie: movieById.get(row.movie) || row.movie,
    adminReply: {
      ...(row.adminReply || {}),
      repliedBy: repliedById.get(row.adminReply?.repliedBy) || row.adminReply?.repliedBy,
    },
  }));
}

exports.getFeedbacks = async (req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM feedbacks ORDER BY "createdAt" DESC`);
    res.json(await populateFeedback(rows));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getFeedback = async (req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM feedbacks WHERE "_id" = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Feedback not found' });
    res.json((await populateFeedback(rows))[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getFeedbackByMovie = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT * FROM feedbacks WHERE movie = $1 ORDER BY "createdAt" DESC`,
      [req.params.movieId]
    );
    res.json(await populateFeedback(rows, '"_id", title, genre', 'name'));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getAverageRating = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT round(avg(rating)::numeric, 1) AS "averageRating", count(*)::integer AS "totalReviews"
       FROM feedbacks WHERE movie = $1`,
      [req.params.movieId]
    );
    res.json({
      averageRating: Number(rows[0].averageRating || 0),
      totalReviews: rows[0].totalReviews,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMyFeedback = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT * FROM feedbacks WHERE "user" = $1 ORDER BY "createdAt" DESC`,
      [req.user.id]
    );
    res.json(await populateFeedback(rows, '"_id", title, genre, "posterUrl"', 'name'));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createFeedback = async (req, res) => {
  try {
    const { movieId, rating, comment } = req.body;
    const movie = (await query(`SELECT "_id" FROM movies WHERE "_id" = $1`, [movieId])).rows[0];
    if (!movie) return res.status(404).json({ message: 'Movie not found' });

    const bookings = (await query(
      `SELECT b.*, s.date, s.time, s.movie
       FROM bookings b LEFT JOIN showtimes s ON s."_id" = b.showtime
       WHERE b."user" = $1 AND b.status = 'confirmed'`,
      [req.user.id]
    )).rows;
    let canReview = false;
    for (const booking of bookings) {
      if (booking.movie !== movieId || !booking.date) continue;
      const duration = (await query(
        `SELECT duration FROM movies WHERE "_id" = $1`,
        [booking.movie]
      )).rows[0]?.duration ?? booking.movieDuration;
      if (isShowEnded(booking, duration)) {
        canReview = true;
        break;
      }
    }
    if (!canReview) {
      return res.status(403).json({
        message: 'You can only review movies you watched (after a confirmed screening has ended)',
      });
    }

    const existing = await query(
      `SELECT 1 FROM feedbacks WHERE "user" = $1 AND movie = $2 LIMIT 1`,
      [req.user.id, movieId]
    );
    if (existing.rowCount) {
      return res.status(400).json({ message: 'You have already reviewed this movie' });
    }

    try {
      const { rows } = await query(
        `INSERT INTO feedbacks ("_id", "user", movie, rating, comment)
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4) RETURNING *`,
        [req.user.id, movieId, rating, comment]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      if (err?.code === '23505') {
        return res.status(400).json({ message: 'You have already reviewed this movie' });
      }
      throw err;
    }
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.updateFeedback = async (req, res) => {
  try {
    const feedback = (await query(`SELECT * FROM feedbacks WHERE "_id" = $1`, [req.params.id])).rows[0];
    if (!feedback) return res.status(404).json({ message: 'Feedback not found' });
    if (String(feedback.user) !== String(req.user.id)) {
      return res.status(403).json({ message: 'You can only edit your own feedback' });
    }

    const rating = Number(req.body.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }
    const hasComment = Object.prototype.hasOwnProperty.call(req.body, 'comment');
    const { rows } = await query(
      `UPDATE feedbacks SET rating = $1,
       comment = CASE WHEN $2 THEN $3 ELSE comment END,
       "updatedAt" = now() WHERE "_id" = $4 RETURNING *`,
      [rating, hasComment, hasComment ? String(req.body.comment ?? '').trim() : null, req.params.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.deleteFeedback = async (req, res) => {
  try {
    const { rows } = await query(`SELECT "user" FROM feedbacks WHERE "_id" = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Feedback not found' });
    if (String(rows[0].user) !== String(req.user.id)) {
      return res.status(403).json({ message: 'You can only delete your own feedback' });
    }
    await query(`DELETE FROM feedbacks WHERE "_id" = $1`, [req.params.id]);
    res.json({ message: 'Feedback deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.replyToFeedback = async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Reply message is required' });
    }
    const existing = (await query(`SELECT * FROM feedbacks WHERE "_id" = $1`, [req.params.id])).rows[0];
    if (!existing) return res.status(404).json({ message: 'Feedback not found' });
    if (existing.adminReply?.message?.trim()) {
      return res.status(400).json({ message: 'A reply was already posted and cannot be changed' });
    }

    const adminReply = {
      message: message.trim(),
      repliedBy: req.user.id,
      repliedAt: new Date().toISOString(),
    };
    const { rows } = await query(
      `UPDATE feedbacks SET "adminReply" = $1::jsonb, "updatedAt" = now()
       WHERE "_id" = $2 AND COALESCE("adminReply"->>'message', '') = ''
       RETURNING *`,
      [JSON.stringify(adminReply), req.params.id]
    );
    if (!rows[0]) {
      return res.status(400).json({ message: 'A reply was already posted and cannot be changed' });
    }
    res.json((await populateFeedback(rows))[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
