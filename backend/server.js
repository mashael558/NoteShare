
require('dns').setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config();

const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const { GridFSBucket } = require('mongodb');
const session = require('express-session');
const MongoStore = require('connect-mongo');

const authRoutes = require('./routes/auth');
const noteRoutes = require('./routes/notes');
const { requireAuthPage } = require('./middleware/auth');
const { csrfProtection } = require('./middleware/csrf');
const { errorHandler } = require('./middleware/errors');

const PORT = process.env.PORT || 3000;
const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/noteshare';

const SESSION_SECRET =
  process.env.SESSION_SECRET || 'dev-only-secret-change-me';

const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

async function start() {
  // Connect to MongoDB
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  const app = express();

  // Initialize GridFS
  const bucket = new GridFSBucket(mongoose.connection.db, {
    bucketName: 'fs',
  });

  app.locals.bucket = bucket;

  console.log('GridFS initialized');

  // Allow the local Live Server frontend to access the backend
  const FRONTEND_ORIGIN = 'http://localhost:5500';

  app.use((req, res, next) => {
    const origin = req.get('Origin');

    if (origin === FRONTEND_ORIGIN) {
      res.setHeader('Access-Control-Allow-Origin', FRONTEND_ORIGIN);
      res.setHeader('Access-Control-Allow-Credentials', 'true');

      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, X-CSRF-Token'
      );

      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET, POST, PUT, PATCH, DELETE, OPTIONS'
      );

      res.setHeader('Access-Control-Expose-Headers', 'X-CSRF-Token');
      res.vary('Origin');
    }

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }

    next();
  });

  // Read JSON request bodies
  app.use(express.json());

  // Sessions stored in MongoDB
  app.use(
    session({
      name: 'noteshare.sid',
      secret: SESSION_SECRET,
      resave: false,
      saveUninitialized: false,

      store: MongoStore.create({
        mongoUrl: MONGO_URI,
      }),

      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 2,
      },
    })
  );

  // REST API
  app.use('/api', csrfProtection);
  app.use('/api/auth', authRoutes);
  app.use('/api/notes', noteRoutes);

  app.use('/api', (req, res) =>
    res.status(404).json({ error: 'Endpoint not found.' })
  );

  // Frontend
  app.get('/', (req, res) => res.redirect('/pages/index.html'));

  app.use(requireAuthPage);
  app.use(express.static(FRONTEND_DIR));

  // Error handler
  app.use(errorHandler);

  // Start server
  app.listen(PORT, () => {
    console.log(`NoteShare is running at http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Could not start the server:', err.message);
  process.exit(1);
});
