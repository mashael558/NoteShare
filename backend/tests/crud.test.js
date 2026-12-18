
const mongoose = require('mongoose');

const User = require('../models/User');
const Note = require('../models/Note');
const Rating = require('../models/Ratings');

const MONGO_URI = 'mongodb://127.0.0.1:27017/noteshare_test';

async function runTests() {
  let user;
  let reviewer;
  let note;
  let rating;

  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to test database');

    // Clean only the test collections.
    await Promise.all([
      User.deleteMany({ email: /^crud-test-/ }),
      Note.deleteMany({ title: /^CRUD Test -/ }),
    ]);

    // CREATE: Users
    user = await User.create({
      fullName: 'CRUD Test Owner',
      email: 'crud-test-owner@example.com',
      passwordHash: 'test_hash',
    });

    reviewer = await User.create({
      fullName: 'CRUD Test Reviewer',
      email: 'crud-test-reviewer@example.com',
      passwordHash: 'test_hash',
    });

    console.log('PASS: Create users');

    // READ: User
    const foundUser = await User.findById(user._id);
    if (!foundUser || foundUser.email !== user.email) {
      throw new Error('User read failed');
    }

    console.log('PASS: Read user');

    // UPDATE: User
    await User.findByIdAndUpdate(user._id, {
      fullName: 'Updated CRUD Owner',
    });

    const updatedUser = await User.findById(user._id);
    if (updatedUser.fullName !== 'Updated CRUD Owner') {
      throw new Error('User update failed');
    }

    console.log('PASS: Update user');

    // CREATE: Note
    note = await Note.create({
      title: 'CRUD Test - Cybersecurity',
      major: 'Computer Science',
      course: 'Cybersecurity',
      description: 'A test note for CRUD operations.',
      uploader: user._id,
      file: {
        name: 'test.pdf',
        size: 1024,
        fileId: new mongoose.Types.ObjectId(),
      },
    });

    console.log('PASS: Create note');

    // READ: Note
    const foundNote = await Note.findById(note._id);
    if (!foundNote || foundNote.title !== note.title) {
      throw new Error('Note read failed');
    }

    console.log('PASS: Read note');

    // UPDATE: Note
    await Note.findByIdAndUpdate(note._id, {
      title: 'CRUD Test - Updated Cybersecurity',
    });

    const updatedNote = await Note.findById(note._id);
    if (updatedNote.title !== 'CRUD Test - Updated Cybersecurity') {
      throw new Error('Note update failed');
    }

    console.log('PASS: Update note');

    // CREATE: Rating
    rating = await Rating.create({
      note: note._id,
      user: reviewer._id,
      stars: 5,
    });

    console.log('PASS: Create rating');

    // READ: Rating
    const foundRating = await Rating.findById(rating._id);
    if (!foundRating || foundRating.stars !== 5) {
      throw new Error('Rating read failed');
    }

    console.log('PASS: Read rating');

    // UPDATE: Rating
    await Rating.findByIdAndUpdate(
      rating._id,
      { stars: 4 },
      { runValidators: true }
    );

    const updatedRating = await Rating.findById(rating._id);
    if (updatedRating.stars !== 4) {
      throw new Error('Rating update failed');
    }

    console.log('PASS: Update rating');

    // DELETE: Rating
    await Rating.findByIdAndDelete(rating._id);

    if (await Rating.findById(rating._id)) {
      throw new Error('Rating delete failed');
    }

    console.log('PASS: Delete rating');

    // DELETE: Note
    await Note.findByIdAndDelete(note._id);

    if (await Note.findById(note._id)) {
      throw new Error('Note delete failed');
    }

    console.log('PASS: Delete note');

    // DELETE: Users
    await User.deleteMany({
      _id: { $in: [user._id, reviewer._id] },
    });

    if (
      await User.countDocuments({
        _id: { $in: [user._id, reviewer._id] },
      })
    ) {
      throw new Error('User delete failed');
    }

    console.log('PASS: Delete users');

    console.log('\nAll CRUD tests passed successfully.');
  } catch (error) {
    console.error('\nCRUD TEST FAILED:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

runTests();
