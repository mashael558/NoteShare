
const multer = require('multer');
const { HttpError } = require('./errors');

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },

  fileFilter: (req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(
        new HttpError(400, 'The file must be a PDF.', {
          file: 'The file must be a PDF.',
        })
      );
    }

    cb(null, true);
  },
});

module.exports = {
  uploadPdf: upload.single('file'),
  MAX_FILE_SIZE,
};

