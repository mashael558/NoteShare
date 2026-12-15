
const crypto = require('crypto');

const enabled = () => process.env.ENABLE_CSRF !== 'false';

function getToken(req) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  }
  return req.session.csrfToken;
}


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
