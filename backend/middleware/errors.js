

class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields; 
  }
}


const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);


function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      error: 'The PDF is larger than 10 MB.',
      fields: { file: 'The PDF is larger than 10 MB.' },
    });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: err.message });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }

  const status = err.status || 500;
  if (status >= 500) console.error(err);

  const body = { error: status >= 500 ? 'Server error. Please try again.' : err.message };
  if (err.fields) body.fields = err.fields;
  res.status(status).json(body);
}

module.exports = { HttpError, asyncHandler, errorHandler };
