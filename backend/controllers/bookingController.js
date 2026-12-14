const { pool, query } = require('../config/database');
const { isShowEnded, showEndMsUtc } = require('../utils/showtimeTiming');
const {
  mergeMovieSnapshotIntoBookingPlain,
  resolveMoviesOntoPlainBookings,
} = require('../utils/bookingMovieSnapshot');

async function attachRelated(bookings, includeUser) {
  const showtimeIds = [...new Set(bookings.map((b) => b.showtime).filter(Boolean))];
  const userIds = includeUser ? [...new Set(bookings.map((b) => b.user).filter(Boolean))] : [];
  const movieIds = [];
  const showtimes = showtimeIds.length
    ? (await query(`SELECT * FROM showtimes WHERE "_id" = ANY($1::text[])`, [showtimeIds])).rows
    : [];
  const users = userIds.length
    ? (await query(`SELECT "_id", name, email FROM users WHERE "_id" = ANY($1::text[])`, [userIds])).rows
    : [];
  movieIds.push(...showtimes.map((s) => s.movie).filter(Boolean));
  const movies = movieIds.length
    ? (await query(
      `SELECT "_id", title, genre, duration, "posterUrl", status
       FROM movies WHERE "_id" = ANY($1::text[])`,
      [movieIds]
    )).rows
    : [];
  const showtimeById = new Map(showtimes.map((s) => [s._id, s]));
  const userById = new Map(users.map((u) => [u._id, u]));
  const movieById = new Map(movies.map((m) => [m._id, m]));
  for (const booking of bookings) {
    if (includeUser) booking.user = userById.get(booking.user) || booking.user;
    if (booking.showtime) {
      const showtime = showtimeById.get(booking.showtime);
      if (showtime) {
        if (showtime.movie) showtime.movie = movieById.get(showtime.movie) || showtime.movie;
        booking.showtime = showtime;
      }
    }
  }
  return bookings;
}

async function prepareBookings(bookings, includeUser = false) {
  await attachRelated(bookings, includeUser);
  await resolveMoviesOntoPlainBookings(bookings);
  return bookings.map(mergeMovieSnapshotIntoBookingPlain);
}

exports.getBookings = async (req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM bookings ORDER BY "createdAt" DESC`);
    res.json(await prepareBookings(rows, true));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getBooking = async (req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM bookings WHERE "_id" = $1`, [req.params.id]);
    if (!rows[0]) return res.status(404).json({ message: 'Booking not found' });
    if (req.user.role !== 'admin' && String(rows[0].user) !== String(req.user.id)) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    res.json((await prepareBookings(rows, true))[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMyBookings = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT * FROM bookings WHERE "user" = $1 ORDER BY "createdAt" DESC`,
      [req.user.id]
    );
    res.json(await prepareBookings(rows));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMyWatchedMovies = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT * FROM bookings WHERE "user" = $1 AND status = 'confirmed'`,
      [req.user.id]
    );
    const bookings = await prepareBookings(rows);
    const bestByMovie = new Map();
    for (const booking of bookings) {
      const showtime = booking.showtime;
      const movie = showtime?.movie;
      if (!showtime || !movie || !String(movie.title || '').trim()) continue;
      if (!isShowEnded(showtime, movie.duration)) continue;
      const id = String(movie._id || booking.movieRef || showtime._id);
      const endMs = showEndMsUtc(showtime, movie.duration);
      const previous = bestByMovie.get(id);
      if (!previous || endMs > previous.endMs) {
        bestByMovie.set(id, {
          movie,
          lastEndedAt: new Date(endMs).toISOString(),
          endMs,
        });
      }
    }
    const rowsOut = Array.from(bestByMovie.values()).map(({ movie, lastEndedAt }) => ({
      movie,
      lastEndedAt,
    }));
    rowsOut.sort((a, b) => (a.lastEndedAt < b.lastEndedAt ? 1 : -1));
    res.json(rowsOut);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getTakenSeatsForShowtime = async (req, res) => {
  try {
    const { rows } = await query(
      `SELECT seats FROM bookings WHERE showtime = $1 AND status = 'confirmed'`,
      [req.params.showtimeId]
    );
    res.json({ takenSeats: rows.flatMap((booking) => booking.seats || []) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createBooking = async (req, res) => {
  if (req.user?.role === 'admin') {
    return res.status(403).json({ message: 'Staff accounts cannot make bookings' });
  }
  const { showtimeId, seats } = req.body;
  if (!Array.isArray(seats) || seats.length === 0) {
    return res.status(400).json({ message: 'Select at least one seat' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: showtimes } = await client.query(
      `SELECT s.*, jsonb_build_object(
        '_id', m."_id", 'title', m.title, 'posterUrl', m."posterUrl",
        'duration', m.duration, 'mediaType', m."mediaType"
      ) AS movie
       FROM showtimes s JOIN movies m ON m."_id" = s.movie
       WHERE s."_id" = $1 FOR UPDATE OF s`,
      [showtimeId]
    );
    const showtime = showtimes[0];
    if (!showtime) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Showtime not found' });
    }
    if (showtime.movie?.mediaType === 'series') {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'TV series entries cannot be booked as cinema screenings' });
    }

    const { rows: soldRows } = await client.query(
      `SELECT COALESCE(sum(cardinality(seats)), 0)::integer AS sold
       FROM bookings WHERE showtime = $1 AND status = 'confirmed'`,
      [showtimeId]
    );
    const remaining = Math.max(0, showtime.totalSeats - soldRows[0].sold);
    if (remaining < seats.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: `Only ${remaining} seat(s) available` });
    }

    const { rows: existingBookings } = await client.query(
      `SELECT seats FROM bookings WHERE showtime = $1 AND status = 'confirmed'`,
      [showtimeId]
    );
    const takenSeats = existingBookings.flatMap((booking) => booking.seats || []);
    const conflicts = seats.filter((seat) => takenSeats.includes(seat));
    if (conflicts.length) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: `Seats already taken: ${conflicts.join(', ')}` });
    }

    const { rows } = await client.query(
      `INSERT INTO bookings (
        "_id", "user", showtime, seats, "totalPrice", status,
        "movieRef", "movieTitle", "moviePosterUrl", "movieDuration"
      ) VALUES (gen_random_uuid()::text, $1, $2, $3, $4, 'confirmed', $5, $6, $7, $8)
      RETURNING *`,
      [
        req.user.id,
        showtimeId,
        seats,
        seats.length * 10,
        showtime.movie?._id || showtime.movie,
        showtime.movie?.title,
        showtime.movie?.posterUrl || null,
        showtime.movie?.duration || null,
      ]
    );
    await client.query('COMMIT');
    res.status(201).json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: err.message });
  } finally {
    client.release();
  }
};

exports.cancelBooking = async (req, res) => {
  try {
    const { rows } = await query(`SELECT * FROM bookings WHERE "_id" = $1`, [req.params.id]);
    const booking = rows[0];
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (String(booking.user) !== String(req.user.id)) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (booking.status === 'cancelled') {
      return res.status(400).json({ message: 'Booking already cancelled' });
    }

    let showtime = null;
    if (booking.showtime) {
      showtime = (await query(`SELECT * FROM showtimes WHERE "_id" = $1`, [booking.showtime])).rows[0];
    }
    if (showtime) {
      const movie = (await query(
        `SELECT duration FROM movies WHERE "_id" = $1`,
        [showtime.movie]
      )).rows[0];
      const duration = movie?.duration ?? booking.movieDuration;
      if (isShowEnded(showtime, duration)) {
        return res.status(400).json({
          message: 'This screening has ended; the booking cannot be cancelled',
        });
      }
    }

    const updated = await query(
      `UPDATE bookings SET status = 'cancelled', "updatedAt" = now()
       WHERE "_id" = $1 RETURNING *`,
      [req.params.id]
    );
    res.json({ message: 'Booking cancelled successfully', booking: updated.rows[0] });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteBooking = async (req, res) => {
  try {
    const { rows } = await query(`DELETE FROM bookings WHERE "_id" = $1 RETURNING "_id"`, [
      req.params.id,
    ]);
    if (!rows[0]) return res.status(404).json({ message: 'Booking not found' });
    res.json({ message: 'Booking deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
