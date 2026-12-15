// Server-side checks. The frontend checks the same rules, but a request can be
// sent without the website, so the server must not trust it.

function validateNoteFields(body) {
  const clean = {
    title: String(body.title ?? '').trim(),
    major: String(body.major ?? '').trim(),
    course: String(body.course ?? '').trim(),
    description: String(body.description ?? '').trim(),
  };
  const fields = {};
  if (clean.title.length < 3 || clean.title.length > 120) {
    fields.title = 'Title must be 3 to 120 characters.';
  }
  if (!clean.major) fields.major = 'Choose a major.';
  if (!clean.course) fields.course = 'Choose a course.';
  if (clean.description.length < 10 || clean.description.length > 600) {
    fields.description = 'Description must be 10 to 600 characters.';
  }
  return { clean, fields };
}

// A real PDF starts with "%PDF-", so the content is checked, not only the name.
function validatePdf(file, required) {
  if (!file) return required ? 'Choose a PDF file.' : null;
  if (file.size === 0) return 'The PDF file is empty.';
  if (file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') return 'The file must be a PDF.';
  return null;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegistration(body) {
  const clean = {
    fullName: String(body.fullName ?? '').trim(),
    email: String(body.email ?? '').trim().toLowerCase(),
  };
  const password = String(body.password ?? '');
  const fields = {};
  if (clean.fullName.length < 1 || clean.fullName.length > 100) {
    fields.fullName = 'Full name must be 1 to 100 characters.';
  }
  if (clean.email.length > 254 || !EMAIL_PATTERN.test(clean.email)) {
    fields.email = 'Enter a valid email address.';
  }
  if (password.length < 8) fields.password = 'Password must be at least 8 characters.';
  // The current frontend does not send confirmPassword; it is checked only when present.
  if (body.confirmPassword !== undefined && String(body.confirmPassword) !== password) {
    fields.confirmPassword = 'Passwords do not match.';
  }
  return { clean, password, fields };
}

module.exports = { validateNoteFields, validatePdf, validateRegistration };
