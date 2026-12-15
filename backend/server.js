require('dns').setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config();

const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');

const authRoutes = require('./routes/auth');
const noteRoutes = require('./routes/notes');
const { requireAuthPage } = require('./middleware/auth');
const { csrfProtection } = require('./middleware/csrf');
const { errorHandler } = require('./middleware/errors');

const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/noteshare';
const SESSION_SECRET = process.env.SESSION_SECRET || 'dev-only-secret-change-me';
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');

async function start() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB');

  const app = express();

  // Reads JSON request bodies (multipart uploads are handled by multer in the notes routes).
  app.use(express.json());

  // Sessions are stored in MongoDB, so students stay signed in after the server restarts.
  app.use(
    session({
      name: 'noteshare.sid',
      secret: SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({ mongoUrl: MONGO_URI }),
      cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 2 }, // 2 hours
    })
  );

  // REST API
  app.use('/api', csrfProtection);
  app.use('/api/auth', authRoutes);
  app.use('/api/notes', noteRoutes);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found.' }));

  // Frontend (pages, css, js and assets live in the frontend folder).
  // Every HTML page except login/register needs a signed-in student.
  app.get('/', (req, res) => res.redirect('/pages/index.html'));
  app.use(requireAuthPage);
  app.use(express.static(FRONTEND_DIR));

  app.use(errorHandler);

  app.listen(PORT, () => console.log(`NoteShare is running at http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Could not start the server:', err.message);
  process.exit(1);
});
