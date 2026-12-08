const { test } = require('node:test');
const assert = require('node:assert/strict');

const databasePath = require.resolve('../config/database');
require.cache[databasePath] = {
  id: databasePath,
  filename: databasePath,
  loaded: true,
  exports: { query: async () => ({ rows: [{ _id: 'movie-1', title: 'Example', mediaType: 'movie', streamUrl: 'https://media.example/movie.mp4' }] }) },
};
const movies = require('../controllers/movieController');

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
}

test('public movie endpoints expose availability without the playback URL', async () => {
  for (const handler of [movies.getMovies, movies.getTrendingMovies, movies.getMoviesByStatus, movies.getMovie]) {
    const res = response();
    await handler({ params: { id: 'movie-1', status: 'Now Showing' } }, res);
    const movie = Array.isArray(res.body) ? res.body[0] : res.body;
    assert.equal(res.statusCode, 200);
    assert.equal(movie.hasStream, true);
    assert.equal(Object.hasOwn(movie, 'streamUrl'), false);
  }
});

test('playback endpoint returns the configured URL', async () => {
  const res = response();
  await movies.getPlayback({ params: { id: 'movie-1' } }, res);
  assert.deepEqual(res.body, { streamUrl: 'https://media.example/movie.mp4' });
});
