const { query } = require('../config/database');

async function getConfirmedSeatsSoldCount(showtimeId) {
  if (!showtimeId) return 0;
  const { rows } = await query(
    `SELECT COALESCE(sum(cardinality(seats)), 0)::integer AS sold
     FROM bookings WHERE showtime = $1 AND status = 'confirmed'`,
    [showtimeId]
  );
  return rows[0].sold;
}

function remainingFromTotalAndSold(totalSeats, sold) {
  return Math.max(0, (totalSeats || 0) - (sold || 0));
}

async function withComputedAvailableOne(showtime) {
  if (!showtime) return showtime;
  const sold = await getConfirmedSeatsSoldCount(showtime._id);
  return {
    ...showtime,
    availableSeats: remainingFromTotalAndSold(showtime.totalSeats, sold),
  };
}

async function withComputedAvailableMany(showtimes) {
  if (!showtimes?.length) return showtimes;
  const ids = showtimes.map((showtime) => showtime._id);
  const { rows } = await query(
    `SELECT showtime, COALESCE(sum(cardinality(seats)), 0)::integer AS sold
     FROM bookings
     WHERE showtime = ANY($1::text[]) AND status = 'confirmed'
     GROUP BY showtime`,
    [ids]
  );
  const soldByShowtime = new Map(rows.map((row) => [row.showtime, row.sold]));
  return showtimes.map((showtime) => ({
    ...showtime,
    availableSeats: remainingFromTotalAndSold(
      showtime.totalSeats,
      soldByShowtime.get(showtime._id) || 0
    ),
  }));
}

module.exports = {
  getConfirmedSeatsSoldCount,
  remainingFromTotalAndSold,
  withComputedAvailableOne,
  withComputedAvailableMany,
};
