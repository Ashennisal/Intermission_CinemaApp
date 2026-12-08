function jsonResponse(description, schema = { $ref: '#/components/schemas/Record' }) {
  return {
    description,
    content: {
      'application/json': { schema },
    },
  };
}

function requestBody(schema) {
  return {
    required: true,
    content: {
      'application/json': { schema: { $ref: `#/components/schemas/${schema}` } },
    },
  };
}

function pathParameters(path) {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => ({
    name: match[1],
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }));
}

function operation(path, tag, summary, options = {}) {
  const {
    auth = true,
    admin = false,
    body,
    status = 200,
    list = false,
    successSchema,
    description,
  } = options;
  const access = admin ? 'Admin access required.' : auth ? 'Authentication required.' : 'Public endpoint.';
  const responses = {
    [status]: jsonResponse(
      status === 201 ? 'Created successfully.' : 'Successful response.',
      successSchema
        ? { $ref: `#/components/schemas/${successSchema}` }
        : list
          ? { $ref: '#/components/schemas/RecordList' }
          : undefined
    ),
    400: jsonResponse('Invalid request or credentials.', { $ref: '#/components/schemas/ApiMessage' }),
    404: jsonResponse('Resource not found.', { $ref: '#/components/schemas/ApiMessage' }),
  };
  if (auth) {
    responses[401] = jsonResponse('Authentication required or token invalid.', {
      $ref: '#/components/schemas/ApiMessage',
    });
  }
  if (admin || auth) {
    responses[403] = jsonResponse('Access denied.', { $ref: '#/components/schemas/ApiMessage' });
  }

  return {
    tags: [tag],
    summary,
    description: [access, description].filter(Boolean).join(' '),
    parameters: pathParameters(path),
    security: auth ? [{ bearerAuth: [] }] : [],
    ...(body ? { requestBody: requestBody(body) } : {}),
    responses,
  };
}

const paths = {};
function add(path, method, tag, summary, options) {
  paths[path] = paths[path] || {};
  paths[path][method] = operation(path, tag, summary, options);
}

add('/api/auth/register', 'post', 'Authentication', 'Register a customer account', {
  auth: false, body: 'RegisterRequest', status: 201, successSchema: 'AuthResponse',
});
add('/api/auth/login', 'post', 'Authentication', 'Log in and receive a JWT', {
  auth: false, body: 'LoginRequest', successSchema: 'AuthResponse',
});

add('/api/movies', 'get', 'Movies', 'List active movies', { auth: false, list: true });
add('/api/movies', 'post', 'Movies', 'Create a movie', { admin: true, body: 'MovieInput', status: 201 });
add('/api/movies/trending', 'get', 'Movies', 'List trending movies', { auth: false, list: true });
add('/api/movies/status/{status}', 'get', 'Movies', 'List movies by status', { auth: false, list: true });
add('/api/movies/{id}', 'get', 'Movies', 'Get one active movie', { auth: false });
add('/api/movies/{id}/playback', 'get', 'Movies', 'Get an available movie playback URL', {
  description: 'Requires a signed-in user. The response contains a configured HTTPS media URL.',
});
add('/api/movies/{id}', 'put', 'Movies', 'Update a movie', { admin: true, body: 'MovieUpdate' });
add('/api/movies/{id}', 'delete', 'Movies', 'Archive a movie', { admin: true });

add('/api/showtimes', 'get', 'Showtimes', 'List showtimes', { auth: false, list: true });
add('/api/showtimes', 'post', 'Showtimes', 'Create a showtime', { admin: true, body: 'ShowtimeInput', status: 201 });
add('/api/showtimes/date/{date}', 'get', 'Showtimes', 'List showtimes for a UTC date', { auth: false, list: true });
add('/api/showtimes/movie/{movieId}', 'get', 'Showtimes', 'List showtimes for a movie', { auth: false, list: true });
add('/api/showtimes/{id}', 'get', 'Showtimes', 'Get one showtime', { auth: false });
add('/api/showtimes/{id}', 'put', 'Showtimes', 'Update a showtime', { admin: true, body: 'ShowtimeUpdate' });
add('/api/showtimes/{id}', 'delete', 'Showtimes', 'Delete a future showtime', { admin: true });

add('/api/bookings', 'get', 'Bookings', 'List all bookings', { admin: true, list: true });
add('/api/bookings', 'post', 'Bookings', 'Book seats for a showtime', { body: 'BookingInput', status: 201 });
add('/api/bookings/my', 'get', 'Bookings', 'List the signed-in user’s bookings', { list: true });
add('/api/bookings/my/watched-movies', 'get', 'Bookings', 'List watched movies eligible for feedback', { list: true });
add('/api/bookings/showtime/{showtimeId}/taken', 'get', 'Bookings', 'List taken seats for a showtime');
add('/api/bookings/{id}', 'get', 'Bookings', 'Get a booking owned by the user or any booking as admin');
add('/api/bookings/{id}', 'put', 'Bookings', 'Cancel the user’s booking');
add('/api/bookings/{id}', 'delete', 'Bookings', 'Permanently delete a booking', { admin: true });

add('/api/feedback', 'get', 'Feedback', 'List all feedback', { admin: true, list: true });
add('/api/feedback', 'post', 'Feedback', 'Create feedback for a watched movie', {
  body: 'FeedbackInput', status: 201,
});
add('/api/feedback/my', 'get', 'Feedback', 'List the signed-in user’s feedback', { list: true });
add('/api/feedback/movie/{movieId}', 'get', 'Feedback', 'List feedback for a movie', { auth: false, list: true });
add('/api/feedback/movie/{movieId}/average', 'get', 'Feedback', 'Get a movie’s average rating', { auth: false });
add('/api/feedback/{id}', 'get', 'Feedback', 'Get feedback');
add('/api/feedback/{id}', 'put', 'Feedback', 'Update the author’s feedback', { body: 'FeedbackUpdate' });
add('/api/feedback/{id}', 'delete', 'Feedback', 'Delete the author’s feedback');
add('/api/feedback/{id}/reply', 'put', 'Feedback', 'Reply to feedback', { admin: true, body: 'FeedbackReply' });

add('/api/suggestions', 'get', 'Suggestions', 'List suggestions', { auth: false, list: true });
add('/api/suggestions', 'post', 'Suggestions', 'Create a suggestion', {
  body: 'SuggestionInput', status: 201,
});
add('/api/suggestions/status/{status}', 'get', 'Suggestions', 'List suggestions by status', { auth: false, list: true });
add('/api/suggestions/admin/all', 'get', 'Suggestions', 'List all suggestions for admin review', { admin: true, list: true });
add('/api/suggestions/my', 'get', 'Suggestions', 'List the signed-in user’s suggestions', { list: true });
add('/api/suggestions/{id}', 'get', 'Suggestions', 'Get a suggestion');
add('/api/suggestions/{id}', 'put', 'Suggestions', 'Update the owner’s pending suggestion', { body: 'SuggestionUpdate' });
add('/api/suggestions/{id}', 'delete', 'Suggestions', 'Delete a suggestion as owner or admin');
add('/api/suggestions/{id}/vote', 'put', 'Suggestions', 'Vote for a suggestion');
add('/api/suggestions/{id}/status', 'put', 'Suggestions', 'Change suggestion status', { admin: true, body: 'SuggestionStatus' });

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'Intermission Cinema API',
    version: '1.0.0',
    description: 'Local REST API for movie browsing, showtimes, bookings, feedback, and suggestions.',
  },
  servers: [{ url: 'http://localhost:5000', description: 'Local development API' }],
  tags: [
    { name: 'Authentication' },
    { name: 'Movies' },
    { name: 'Showtimes' },
    { name: 'Bookings' },
    { name: 'Feedback' },
    { name: 'Suggestions' },
  ],
  paths,
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Record: { type: 'object', additionalProperties: true },
      RecordList: { type: 'array', items: { $ref: '#/components/schemas/Record' } },
      ApiMessage: {
        type: 'object',
        properties: { message: { type: 'string' } },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          role: { type: 'string', enum: ['user', 'admin'] },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: {
          token: { type: 'string' },
          user: { $ref: '#/components/schemas/User' },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['name', 'email', 'password'],
        properties: {
          name: { type: 'string', minLength: 1 },
          email: { type: 'string', format: 'email' },
          password: { type: 'string', minLength: 6 },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email' },
          password: { type: 'string' },
        },
      },
      MovieInput: {
        type: 'object',
        required: ['title', 'genre', 'duration'],
        properties: {
          title: { type: 'string' },
          genre: { type: 'string' },
          duration: { type: 'integer', minimum: 1 },
          mediaType: { type: 'string', enum: ['movie', 'series'], default: 'movie' },
          releaseDate: { type: 'string', format: 'date-time', nullable: true },
          description: { type: 'string', nullable: true },
          posterUrl: { type: 'string', nullable: true },
          backdropUrl: { type: 'string', nullable: true },
          streamUrl: { type: 'string', format: 'uri', nullable: true, description: 'HTTPS MP4 or HLS URL for media you are authorized to show.' },
          status: { type: 'string', enum: ['Now Showing', 'Coming Soon'] },
          isTrending: { type: 'boolean' },
        },
      },
      MovieUpdate: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          genre: { type: 'string' },
          duration: { type: 'integer', minimum: 1 },
          mediaType: { type: 'string', enum: ['movie', 'series'] },
          releaseDate: { type: 'string', format: 'date-time', nullable: true },
          description: { type: 'string', nullable: true },
          posterUrl: { type: 'string', nullable: true },
          backdropUrl: { type: 'string', nullable: true },
          streamUrl: { type: 'string', format: 'uri', nullable: true, description: 'HTTPS MP4 or HLS URL for media you are authorized to show.' },
          status: { type: 'string', enum: ['Now Showing', 'Coming Soon'] },
          isTrending: { type: 'boolean' },
        },
      },
      ShowtimeInput: {
        type: 'object',
        required: ['movie', 'date', 'time', 'screenNumber', 'availableSeats', 'totalSeats'],
        properties: {
          movie: { type: 'string' },
          date: { type: 'string', format: 'date-time' },
          time: { type: 'string' },
          screenNumber: { type: 'integer' },
          availableSeats: { type: 'integer', minimum: 0 },
          totalSeats: { type: 'integer', minimum: 1 },
        },
      },
      ShowtimeUpdate: {
        type: 'object',
        properties: {
          movie: { type: 'string' },
          date: { type: 'string', format: 'date-time' },
          time: { type: 'string' },
          screenNumber: { type: 'integer' },
          availableSeats: { type: 'integer', minimum: 0 },
          totalSeats: { type: 'integer', minimum: 1 },
        },
      },
      BookingInput: {
        type: 'object',
        required: ['showtimeId', 'seats'],
        properties: {
          showtimeId: { type: 'string' },
          seats: { type: 'array', items: { type: 'string' }, minItems: 1 },
        },
      },
      FeedbackInput: {
        type: 'object',
        required: ['movieId', 'rating'],
        properties: {
          movieId: { type: 'string' },
          rating: { type: 'number', minimum: 1, maximum: 5 },
          comment: { type: 'string' },
        },
      },
      FeedbackUpdate: {
        type: 'object',
        required: ['rating'],
        properties: {
          rating: { type: 'number', minimum: 1, maximum: 5 },
          comment: { type: 'string' },
        },
      },
      FeedbackReply: {
        type: 'object',
        required: ['message'],
        properties: { message: { type: 'string', minLength: 1 } },
      },
      SuggestionInput: {
        type: 'object',
        required: ['movieTitle'],
        properties: {
          movieTitle: { type: 'string', minLength: 2 },
          description: { type: 'string' },
        },
      },
      SuggestionUpdate: {
        type: 'object',
        required: ['movieTitle'],
        properties: {
          movieTitle: { type: 'string', minLength: 2 },
          description: { type: 'string' },
        },
      },
      SuggestionStatus: {
        type: 'object',
        required: ['status'],
        properties: { status: { type: 'string', enum: ['pending', 'approved', 'rejected'] } },
      },
    },
  },
};
