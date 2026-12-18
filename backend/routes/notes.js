
const express = require('express');
const mongoose = require('mongoose');
const { Readable } = require('stream');

const Note = require('../models/Note');
const Rating = require('../models/Ratings');
const { requireAuth } = require('../middleware/auth');
const { uploadPdf } = require('../middleware/upload');
const { HttpError, asyncHandler } = require('../middleware/errors');
const { validateNoteFields, validatePdf } = require('../utils/validate');
const { toClient } = require('../utils/serialize');

const router = express.Router();

router.use(requireAuth);

// Escape special characters in search queries
const escapeRegex = (text) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Validate MongoDB ID
function parseId(id) {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) {
    throw new HttpError(404, 'Summary not found.');
  }

  return id;
}

// Restore Arabic file names
const fixFileName = (name) =>
  Buffer.from(name, 'latin1').toString('utf8');

// Get GridFS bucket
function getBucket(req) {
  const bucket = req.app.locals.bucket;

  if (!bucket) {
    throw new HttpError(500, 'File storage is not initialized.');
  }

  return bucket;
}

// Upload file to GridFS
function uploadToGridFS(bucket, file) {
  return new Promise((resolve, reject) => {
    const filename = fixFileName(file.originalname);

    const uploadStream = bucket.openUploadStream(filename, {
      contentType: 'application/pdf',
      metadata: {
        originalName: filename,
        size: file.size,
      },
    });

    uploadStream.on('finish', () => {
      resolve(uploadStream.id);
    });

    uploadStream.on('error', reject);

    Readable.from([file.buffer]).pipe(uploadStream);
  });
}

// Delete file from GridFS
async function deleteGridFSFile(bucket, fileId) {
  if (!fileId) return;

  try {
    await bucket.delete(fileId);
  } catch (err) {
    // Ignore the error if the file does not exist
    if (err.code !== 26) {
      throw err;
    }
  }
}

// Load note with uploader information
const loadNote = (id) =>
  Note.findById(id).populate('uploader', 'fullName');

// Check note ownership
function assertOwner(note, userId) {
  if (String(note.uploader) !== String(userId)) {
    throw new HttpError(
      403,
      'Only the student who uploaded this summary can do that.'
    );
  }
}

// ======================================
// GET ALL NOTES
// ======================================

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { q, major, course, mine } = req.query;

    const filter = {};

    if (major) filter.major = String(major);
    if (course) filter.course = String(course);

    if (mine === 'true' || mine === '1') {
      filter.uploader = req.session.userId;
    }

    if (q && String(q).trim()) {
      const pattern = new RegExp(
        escapeRegex(String(q).trim()),
        'i'
      );

      filter.$or = [
        { title: pattern },
        { description: pattern },
        { course: pattern },
      ];
    }

    const notes = await Note.find(filter)
      .sort({ createdAt: -1 })
      .populate('uploader', 'fullName');

    res.json({ notes: notes.map(toClient) });
  })
);

// ======================================
// DOWNLOAD NOTE FILE
// ======================================

router.get(
  '/:id/file',
  asyncHandler(async (req, res) => {
    const bucket = getBucket(req);

    const note = await Note.findById(
      parseId(req.params.id)
    );

    if (!note) {
      throw new HttpError(404, 'Summary not found.');
    }

    const fileId = note.file.fileId;

    const files = await bucket
      .find({ _id: fileId })
      .toArray();

    if (!files.length) {
      throw new HttpError(404, 'File not found.');
    }

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Length': note.file.size,
      'Content-Disposition':
        `attachment; filename*=UTF-8''${encodeURIComponent(note.file.name)}`,
    });

    const downloadStream = bucket.openDownloadStream(fileId);

    downloadStream.on('error', (err) => {
      if (!res.headersSent) {
        res.destroy(err);
      } else {
        res.destroy(err);
      }
    });

    downloadStream.pipe(res);
  })
);

// ======================================
// GET SINGLE NOTE
// ======================================

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const note = await loadNote(
      parseId(req.params.id)
    );

    if (!note) {
      throw new HttpError(404, 'Summary not found.');
    }

    res.json({ note: toClient(note) });
  })
);

// ======================================
// CREATE NOTE
// ======================================

router.post(
  '/',
  uploadPdf,
  asyncHandler(async (req, res) => {
    const bucket = getBucket(req);

    const { clean, fields } = validateNoteFields(req.body);

    const pdfError = validatePdf(req.file, true);

    if (pdfError) {
      fields.file = pdfError;
    }

    if (Object.keys(fields).length) {
      throw new HttpError(
        400,
        'Please fix the highlighted fields.',
        fields
      );
    }

    // Upload PDF to GridFS
    const fileId = await uploadToGridFS(bucket, req.file);

    try {
      const note = await Note.create({
        ...clean,

        uploader: req.session.userId,

        file: {
          name: fixFileName(req.file.originalname),
          size: req.file.size,
          fileId,
        },
      });

      res.status(201).json({
        note: toClient(await loadNote(note._id)),
      });
    } catch (err) {
      // Remove uploaded file if note creation fails
      await deleteGridFSFile(bucket, fileId);
      throw err;
    }
  })
);

// ======================================
// UPDATE NOTE
// ======================================

router.put(
  '/:id',
  uploadPdf,
  asyncHandler(async (req, res) => {
    const bucket = getBucket(req);

    const id = parseId(req.params.id);

    const note = await Note.findById(id);

    if (!note) {
      throw new HttpError(404, 'Summary not found.');
    }

    assertOwner(note, req.session.userId);

    const { clean, fields } = validateNoteFields(req.body);

    const pdfError = validatePdf(req.file, false);

    if (pdfError) {
      fields.file = pdfError;
    }

    if (Object.keys(fields).length) {
      throw new HttpError(
        400,
        'Please fix the highlighted fields.',
        fields
      );
    }

    let newFileId = null;
    const oldFileId = note.file.fileId;

    // Upload replacement file if provided
    if (req.file) {
      newFileId = await uploadToGridFS(bucket, req.file);

      note.file = {
        name: fixFileName(req.file.originalname),
        size: req.file.size,
        fileId: newFileId,
      };
    }

    Object.assign(note, clean);

    try {
      await note.save();
    } catch (err) {
      // Remove new file if note update fails
      if (newFileId) {
        await deleteGridFSFile(bucket, newFileId);
      }

      throw err;
    }

    // Delete old file after successful replacement
    if (newFileId && oldFileId) {
      await deleteGridFSFile(bucket, oldFileId);
    }

    res.json({
      note: toClient(await loadNote(id)),
    });
  })
);

// ======================================
// DELETE NOTE
// ======================================

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const bucket = getBucket(req);

    const note = await Note.findById(
      parseId(req.params.id)
    );

    if (!note) {
      throw new HttpError(404, 'Summary not found.');
    }

    assertOwner(note, req.session.userId);

    const fileId = note.file.fileId;

    await Rating.deleteMany({ note: note._id });

await note.deleteOne();

// Delete associated PDF from GridFS
await deleteGridFSFile(bucket, fileId);

    res.json({ success: true });
  })
);

// ======================================
// RATE NOTE
// ======================================

router.post(
  '/:id/ratings',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const userId = req.session.userId;
    const value = Number(req.body.rating);

    if (!Number.isInteger(value) || value < 1 || value > 5) {
      throw new HttpError(
        400,
        'The rating must be a whole number from 1 to 5.'
      );
    }

    const note = await Note.findById(id).select('uploader');

    if (!note) {
      throw new HttpError(404, 'Summary not found.');
    }

    if (String(note.uploader) === String(userId)) {
      throw new HttpError(
        403,
        'You cannot rate your own summary.'
      );
    }

    try {
      await Rating.findOneAndUpdate(
        { note: id, user: userId },
        { $set: { stars: value } },
        {
          upsert: true,
          new: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        }
      );
    } catch (err) {
      if (err.code !== 11000) throw err;

      await Rating.updateOne(
        { note: id, user: userId },
        { $set: { stars: value } },
        { runValidators: true }
      );
    }

    const summary = await Rating.aggregate([
      { $match: { note: new mongoose.Types.ObjectId(id) } },
      {
        $group: {
          _id: '$note',
          average: { $avg: '$stars' },
          count: { $sum: 1 },
        },
      },
    ]);

    const average = summary.length
      ? Math.round(summary[0].average * 10) / 10
      : 0;

    const count = summary.length ? summary[0].count : 0;

    await Note.updateOne(
      { _id: id },
      {
        $set: {
          avgRating: average,
          ratingsCount: count,
        },
      }
    );

    res.json({
      averageRating: average || null,
      ratingCount: count,
    });
  })
); 

module.exports = router;

