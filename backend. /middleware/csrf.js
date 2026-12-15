// "Security token" (CSRF) protection, matching frontend/js/api.js:
// the server sends the token in the X-CSRF-Token response header, the ApiClient
// remembers it and sends it back in the X-CSRF-Token request header on every
// POST, PUT and DELETE. A request without the right token gets 403.
// Set ENABLE_CSRF=false in .env to turn it off (the frontend then sends nothing).
const crypto = require('crypto');

const enabled = () => process.env.ENABLE_CSRF !== 'false';

function getToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  }
  return req.session.csrfToken;
}

// Adds the current token to the response. Called again after login,
// because a new session (and a new token) is created at that moment.
function attachToken(req, res) {
  if (enabled()) res.set('X-CSRF-Token', getToken(req));
}

function csrfProtection(req, res, next) {
  if (!enabled()) return next();
  attachToken(req, res);

  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-CSRF-Token') !== req.session.csrfToken) {
    return res.status(403).json({ error: 'Invalid security token.' });
  }
  next();
}

module.exports = { csrfProtection, attachToken };
