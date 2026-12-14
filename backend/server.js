const express = require('express');
const cors    = require('cors');
const path    = require('path');
const swaggerUi = require('swagger-ui-express');
require('dotenv').config();

const connectDB = require('./config/db');
const openApiSpec = require('./openapi');

const app = express();

/** Allow local browser clients and devices on the development LAN. */
function corsOrigin(origin, callback) {
  if (!origin) return callback(null, true);
  try {
    const { hostname } = new URL(origin);
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return callback(null, true);
    }
    // Expo / LAN (device on same network)
    if (/^192\.168\.\d+\.\d+$/.test(hostname) || /^10\.\d+\.\d+\.\d+$/.test(hostname)) {
      return callback(null, true);
    }
  } catch {
    return callback(null, false);
  }
  const extras = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (extras.includes(origin)) return callback(null, true);
  return callback(null, false);
}

app.use(
  cors({
    origin: corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  })
);
app.use(express.json());
app.use('/assets', express.static(path.join(__dirname, 'assets')));

app.get('/api-docs.json', (req, res) => res.json(openApiSpec));
app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(openApiSpec, {
    customSiteTitle: 'Intermission Cinema API',
    swaggerOptions: { persistAuthorization: false },
  })
);

// Routes
app.use('/api/auth',        require('./routes/auth'));
app.use('/api/movies',      require('./routes/movies'));
app.use('/api/showtimes',   require('./routes/showtimes'));
app.use('/api/bookings',    require('./routes/bookings'));
app.use('/api/feedback',    require('./routes/feedback'));
app.use('/api/suggestions', require('./routes/suggestions'));

app.get('/', (req, res) => res.send('Cinema API running'));

const PORT = process.env.PORT || 5000;

(async () => {
  await connectDB();
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
})();
