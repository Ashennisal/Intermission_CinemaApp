const { query } = require('../config/database');

async function resolveMoviesOntoPlainBookings(bookings) {
  const ids = [...new Set(bookings
    .map((booking) => booking.showtime?.movie)
    .filter(Boolean)
    .map((movie) => String(typeof movie === 'object' && movie._id != null ? movie._id : movie)))];
  if (!ids.length) return bookings;

  const { rows } = await query(
    `SELECT "_id", title, genre, "posterUrl", duration
     FROM movies WHERE "_id" = ANY($1::text[])`,
    [ids]
  );
  const movies = new Map(rows.map((movie) => [movie._id, movie]));
  for (const booking of bookings) {
    const movieId = booking.showtime?.movie;
    if (movieId && movies.has(String(movieId))) {
      booking.showtime.movie = movies.get(String(movieId));
    }
  }
  return bookings;
}

function mergeMovieSnapshotIntoBookingPlain(booking) {
  if (!booking?.showtime) return booking;
  const movie = booking.showtime.movie;
  if (movie && typeof movie.title === 'string' && movie.title.trim()) return booking;

  if (booking.movieTitle && String(booking.movieTitle).trim()) {
    booking.showtime.movie = {
      _id: booking.movieRef || booking.showtime.movie,
      title: booking.movieTitle,
      posterUrl: booking.moviePosterUrl || undefined,
      duration: booking.movieDuration || undefined,
    };
  }
  return booking;
}

module.exports = {
  mergeMovieSnapshotIntoBookingPlain,
  resolveMoviesOntoPlainBookings,
};
