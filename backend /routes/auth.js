const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { attachToken } = require('../middleware/csrf');
const { HttpError, asyncHandler } = require('../middleware/errors');
const { validateRegistration } = require('../utils/validate');
const { userToClient } = require('../utils/serialize');

const router = express.Router();

// A new session id is created at login to prevent session fixation.
const regenerateSession = (req) =>
  new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));

const emailTaken = () =>
  new HttpError(409, 'This email address is already registered.', {
    email: 'This email address is already registered.',
  });

// POST /api/auth/register   body: { fullName, email, password }
// Creates the account only. The student then signs in from the login page
// (the register page tells the student to "Use the Sign in link below").
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { clean, password, fields } = validateRegistration(req.body);
    if (Object.keys(fields).length) {
      throw new HttpError(400, 'Please fix the highlighted fields.', fields);
    }
    if (await User.exists({ email: clean.email })) throw emailTaken();

    const passwordHash = await bcrypt.hash(password, 10);
    let user;
    try {
      user = await User.create({ ...clean, passwordHash });
    } catch (err) {
      if (err.code === 11000) throw emailTaken(); // two registrations at the same moment
      throw err;
    }
    res.status(201).json({ user: userToClient(user) });
  })
);

// POST /api/auth/login   body: { email, password }
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email ?? '').trim().toLowerCase();
    const password = String(req.body.password ?? '');

    const user = await User.findOne({ email });
    // The same message is used for a wrong email and a wrong password on purpose.
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) throw new HttpError(401, 'Incorrect email or password.');

    await regenerateSession(req);
    req.session.userId = String(user._id);
    attachToken(req, res); // the new session has a new security token
    res.json({ user: userToClient(user) });
  })
);

// POST /api/auth/logout
router.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('noteshare.sid');
    res.json({ success: true });
  });
});

// GET /api/auth/me -> the signed-in student, or 401.
// The frontend calls this on every page to check the session.
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.session.userId);
    if (!user) {
      // The account no longer exists, so the session is not valid anymore.
      return req.session.destroy(() => res.status(401).json({ error: 'Please sign in first.' }));
    }
    res.json({ user: userToClient(user) });
  })
);

module.exports = router;
