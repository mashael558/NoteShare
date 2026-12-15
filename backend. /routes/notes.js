const express = require('express');
const Note = require('../models/Note');
const { requireAuth } = require('../middleware/auth');
const { uploadPdf } = require('../middleware/upload');
const { HttpError, asyncHandler } = require('../middleware/errors');
const { validateNoteFields, validatePdf } = require('../utils/validate');
const { toClient, ratingSummary } = require('../utils/serialize');

const router = express.Router();

// Every route in this file needs a signed-in student.
router.use(requireAuth);

/* ---------- helpers ---------- */

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function parseId(id) {
  if (!/^[0-9a-fA-F]{24}$/.test(id)) throw new HttpError(404, 'Summary not found.');
  return id;
}

// multer reads file names as latin1, which breaks Arabic names. This restores them.
const fixFileName = (name) => Buffer.from(name, 'latin1').toString('utf8');

const loadNote = (id) => Note.findById(id).populate('uploader', 'fullName');

function assertOwner(note, userId) {
  if (String(note.uploader) !== String(userId)) {
    throw new HttpError(403, 'Only the student who uploaded this summary can do that.');
  }
}

/* ---------- routes ---------- */

// GET /api/notes?q=&major=&course=&mine=true  -> { notes: [...] }   (read only)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { q, major, course, mine } = req.query;
    const filter = {};

    if (major) filter.major = String(major);
    if (course) filter.course = String(course);
    if (mine === 'true' || mine === '1') filter.uploader = req.session.userId;
    if (q && String(q).trim()) {
      const pattern = new RegExp(escapeRegex(String(q).trim()), 'i');
      filter.$or = [{ title: pattern }, { description: pattern }, { course: pattern }];
    }

    const notes = await Note.find(filter).sort({ createdAt: -1 }).populate('uploader', 'fullName');
    res.json({ notes: notes.map(toClient) });
  })
);

// GET /api/notes/:id/file  -> downloads the PDF
router.get(
  '/:id/file',
  asyncHandler(async (req, res) => {
    const note = await Note.findById(parseId(req.params.id)).select('+file.data');
    if (!note) throw new HttpError(404, 'Summary not found.');

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Length': note.file.data.length,
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(note.file.name)}`,
    });
    res.send(note.file.data);
  })
);

// GET /api/notes/:id  -> { note }
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const note = await loadNote(parseId(req.params.id));
    if (!note) throw new HttpError(404, 'Summary not found.');
    res.json({ note: toClient(note) });
  })
);

// POST /api/notes  (multipart form: title, major, course, description, file)  -> 201 { note }
router.post(
  '/',
  uploadPdf,
  asyncHandler(async (req, res) => {
    const { clean, fields } = validateNoteFields(req.body);
    const pdfError = validatePdf(req.file, true);
    if (pdfError) fields.file = pdfError;
    if (Object.keys(fields).length) {
      throw new HttpError(400, 'Please fix the highlighted fields.', fields);
    }

    const note = await Note.create({
      ...clean,
      uploader: req.session.userId,
      file: {
        name: fixFileName(req.file.originalname),
        size: req.file.size,
        data: req.file.buffer,
      },
    });

    res.status(201).json({ note: toClient(await loadNote(note._id)) });
  })
);

// PUT /api/notes/:id  (same form as upload, the PDF is optional)  -> { note }
router.put(
  '/:id',
  uploadPdf,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const note = await Note.findById(id);
    if (!note) throw new HttpError(404, 'Summary not found.');
    assertOwner(note, req.session.userId);

    const { clean, fields } = validateNoteFields(req.body);
    const pdfError = validatePdf(req.file, false);
    if (pdfError) fields.file = pdfError;
    if (Object.keys(fields).length) {
      throw new HttpError(400, 'Please fix the highlighted fields.', fields);
    }

    Object.assign(note, clean);
    if (req.file) {
      note.file = {
        name: fixFileName(req.file.originalname),
        size: req.file.size,
        data: req.file.buffer,
      };
    }
    await note.save();

    res.json({ note: toClient(await loadNote(id)) });
  })
);

// DELETE /api/notes/:id  -> { success: true }
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const note = await Note.findById(parseId(req.params.id)).select('uploader');
    if (!note) throw new HttpError(404, 'Summary not found.');
    assertOwner(note, req.session.userId);

    await note.deleteOne();
    res.json({ success: true });
  })
);

// POST /api/notes/:id/ratings   body: { rating: 1-5 }  -> { averageRating, ratingCount }
router.post(
  '/:id/ratings',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const userId = req.session.userId;

    const value = Number(req.body.rating);
    if (!Number.isInteger(value) || value < 1 || value > 5) {
      throw new HttpError(400, 'The rating must be a whole number from 1 to 5.');
    }

    const note = await Note.findById(id).select('uploader');
    if (!note) throw new HttpError(404, 'Summary not found.');
    if (String(note.uploader) === String(userId)) {
      throw new HttpError(403, 'You cannot rate your own summary.');
    }

    // One rating per student: change the old one if it exists, otherwise add a new one.
    const updated = await Note.updateOne(
      { _id: id, 'ratings.user': userId },
      { $set: { 'ratings.$.value': value } }
    );
    if (updated.matchedCount === 0) {
      await Note.updateOne(
        { _id: id, 'ratings.user': { $ne: userId } },
        { $push: { ratings: { user: userId, value } } }
      );
    }

    res.json(ratingSummary(await Note.findById(id).select('ratings')));
  })
);

module.exports = router;
