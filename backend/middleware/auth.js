
function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Please sign in first.' });
  }
  next();
}



const PUBLIC_PAGES = new Set(['/pages/login.html', '/pages/register.html']);

function requireAuthPage(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();

  const isPage = req.path.endsWith('.html');
  if (!isPage || PUBLIC_PAGES.has(req.path) || req.session.userId) return next();

  res.redirect('/pages/login.html');
}

module.exports = { requireAuth, requireAuthPage };
