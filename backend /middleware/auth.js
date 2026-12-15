// Authentication middleware.

// For API routes: no session -> 401 JSON (the frontend then sends the student to the login page).
function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: 'Please sign in first.' });
  }
  next();
}

// For HTML pages: no session -> redirect to the login page.
// Login and register stay public; every other page needs a signed-in student.
const PUBLIC_PAGES = new Set(['/pages/login.html', '/pages/register.html']);

function requireAuthPage(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();

  const isPage = req.path.endsWith('.html');
  if (!isPage || PUBLIC_PAGES.has(req.path) || req.session.userId) return next();

  res.redirect('/pages/login.html');
}

module.exports = { requireAuth, requireAuthPage };
