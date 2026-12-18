const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const User = require('../models/User');
const Note = require('../models/Note');
const Rating = require('../models/Ratings');

let passed = 0;
let failed = 0;

function test(name, callback) {
  try {
    callback();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (error) {
    console.log(`FAIL: ${name}`);
    console.log(error.message);
    failed++;
  }
}

const userId = new mongoose.Types.ObjectId();
const noteId = new mongoose.Types.ObjectId();

const validUser = {
  fullName: 'Test User',
  email: 'test@example.com',
  passwordHash: 'hashed_password',
};

const validNote = {
  title: 'Introduction to Cybersecurity',
  major: 'Computer Science',
  course: 'Cybersecurity',
  description: 'An introductory note about cybersecurity concepts.',
  uploader: userId,
  file: {
    name: 'cybersecurity.pdf',
    size: 1024,
    fileId: new mongoose.Types.ObjectId(),
  },
};

const validRating = {
  note: noteId,
  user: userId,
  stars: 5,
};

// User tests
test('User accepts valid data', () => {
  assert.equal(new User(validUser).validateSync(), undefined);
});

test('User requires fullName', () => {
  const user = new User({ email: 'test@example.com', passwordHash: 'hashed_password' });
  assert.ok(user.validateSync().errors.fullName);
});

test('User requires email', () => {
  const user = new User({ fullName: 'Test User', passwordHash: 'hashed_password' });
  assert.ok(user.validateSync().errors.email);
});

test('User email has a unique index', () => {
  assert.ok(User.schema.indexes().some(([fields, options]) =>
    fields.email === 1 && options.unique === true
  ));
});

// Note tests
test('Note accepts valid data', () => {
  assert.equal(new Note(validNote).validateSync(), undefined);
});

test('Note requires title', () => {
  const note = new Note({ ...validNote, title: '' });
  assert.ok(note.validateSync().errors.title);
});

test('Note requires uploader', () => {
  const note = new Note({ ...validNote, uploader: undefined });
  assert.ok(note.validateSync().errors.uploader);
});

test('Note requires file name', () => {
  const note = new Note({
    ...validNote,
    file: { size: 1024, fileId: new mongoose.Types.ObjectId() },
  });
  assert.ok(note.validateSync().errors['file.name']);
});

test('Note requires file size', () => {
  const note = new Note({
    ...validNote,
    file: { name: 'test.pdf', fileId: new mongoose.Types.ObjectId() },
  });
  assert.ok(note.validateSync().errors['file.size']);
});

test('Note requires file ID', () => {
  const note = new Note({
    ...validNote,
    file: { name: 'test.pdf', size: 1024 },
  });
  assert.ok(note.validateSync().errors['file.fileId']);
});

test('Note has default rating values', () => {
  const note = new Note(validNote);
  assert.equal(note.avgRating, 0);
  assert.equal(note.ratingsCount, 0);
});

// Rating tests
test('Rating accepts valid data', () => {
  assert.equal(new Rating(validRating).validateSync(), undefined);
});

test('Rating rejects stars below 1', () => {
  const rating = new Rating({ ...validRating, stars: 0 });
  assert.ok(rating.validateSync().errors.stars);
});

test('Rating rejects stars above 5', () => {
  const rating = new Rating({ ...validRating, stars: 6 });
  assert.ok(rating.validateSync().errors.stars);
});

test('Rating rejects decimal stars', () => {
  const rating = new Rating({ ...validRating, stars: 3.5 });
  assert.ok(rating.validateSync().errors.stars);
});

test('Rating has a unique note-user index', () => {
  assert.ok(Rating.schema.indexes().some(([fields, options]) =>
    fields.note === 1 && fields.user === 1 && options.unique === true
  ));
});

console.log('\n========== TEST SUMMARY ==========');
console.log(`Passed: ${passed}`);
console.log(`Failed: ${failed}`);
