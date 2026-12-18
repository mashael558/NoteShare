
require('dotenv').config();

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { GridFSBucket } = require('mongodb');

const User = require('./models/User');
const Note = require('./models/Note');
const Rating = require('./models/Ratings');

const BUCKET_NAME = 'fs';


function createSamplePdf() {
  const streamContent =
    'BT /F1 16 Tf 40 120 Td (NoteShare Sample PDF) Tj ET';

  const streamLength = Buffer.byteLength(streamContent, 'latin1');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];

  for (const object of objects) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += object;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'latin1');

  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';

  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n`;
  pdf += `startxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(pdf, 'latin1');
}

async function uploadSamplePdf(bucket) {
  const uploadStream = bucket.openUploadStream('seed-note.pdf', {
    contentType: 'application/pdf',
  });

  await new Promise((resolve, reject) => {
    uploadStream.on('finish', resolve);
    uploadStream.on('error', reject);
    uploadStream.end(createSamplePdf());
  });

  return uploadStream.id;
}

async function getOrCreateUser(fullName, email, password) {
  let user = await User.findOne({ email });

  if (!user) {
    const passwordHash = await bcrypt.hash(password, 10);
    user = await User.create({
      fullName,
      email,
      passwordHash,
    });
  }

  return user;
}

async function seed() {
  if (!process.env.MONGO_URI) {
    throw new Error(
      'MONGO_URI is missing. Configure your local .env before running the seed.'
    );
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');

  const bucket = new GridFSBucket(mongoose.connection.db, {
    bucketName: BUCKET_NAME,
  });

  const owner = await getOrCreateUser(
    'NoteShare Owner',
    'owner@example.com',
    'Owner12345'
  );

  const reviewer = await getOrCreateUser(
    'NoteShare Reviewer',
    'reviewer@example.com',
    'Reviewer12345'
  );

  let note = await Note.findOne({
    title: 'Introduction to Cybersecurity',
    uploader: owner._id,
  });

  if (!note) {
    const fileId = await uploadSamplePdf(bucket);

    note = await Note.create({
      title: 'Introduction to Cybersecurity',
      major: 'Computer Science',
      course: 'Cybersecurity Fundamentals',
      description:
        'A sample note covering basic cybersecurity concepts and security principles.',
      uploader: owner._id,
      file: {
        name: 'seed-note.pdf',
        size: createSamplePdf().length,
        fileId,
      },
    });

    console.log('Sample note created');
  }

  await Rating.findOneAndUpdate(
    { note: note._id, user: reviewer._id },
    { $set: { stars: 5 } },
    { upsert: true, new: true, runValidators: true }
  );

  const summary = await Rating.aggregate([
    { $match: { note: note._id } },
    {
      $group: {
        _id: '$note',
        average: { $avg: '$stars' },
        count: { $sum: 1 },
      },
    },
  ]);

  const average = summary[0]?.average || 0;
  const count = summary[0]?.count || 0;

  note.avgRating = average;
  note.ratingsCount = count;
  await note.save();

  console.log('Seed completed successfully');
  console.log({
    users: 2,
    notes: 1,
    ratings: count,
    averageRating: average,
  });
}

seed()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
