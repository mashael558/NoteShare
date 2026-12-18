
require('dns').setServers(['8.8.8.8', '1.1.1.1']);
require('dotenv').config();

const mongoose = require('mongoose');

const Note = require('../models/Note');
const Rating = require('../models/Ratings');

async function migrateRatings() {
  try {
    await mongoose.connect(
      process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/noteshare'
    );

    console.log('Connected to MongoDB');

    const notes = await Note.find({
      'ratings.0': { $exists: true },
    });

    let migrated = 0;

    for (const note of notes) {
      for (const oldRating of note.ratings) {
        if (!oldRating.user) {
          console.warn(`Skipped rating without user in note ${note._id}`);
          continue;
        }

        await Rating.updateOne(
          {
            note: note._id,
            user: oldRating.user,
          },
          {
            $setOnInsert: {
              stars: oldRating.value,
            },
          },
          {
            upsert: true,
            runValidators: true,
          }
        );

        migrated++;
      }
    }

    const allNotes = await Note.find().select('_id');

    for (const note of allNotes) {
      const result = await Rating.aggregate([
        { $match: { note: note._id } },
        {
          $group: {
            _id: null,
            average: { $avg: '$stars' },
            count: { $sum: 1 },
          },
        },
      ]);

      const average = result.length
        ? Math.round(result[0].average * 10) / 10
        : 0;

      const count = result.length ? result[0].count : 0;

      await Note.updateOne(
        { _id: note._id },
        {
          $set: {
            avgRating: average,
            ratingsCount: count,
          },
        }
      );
    }

    console.log('Migration completed');
    console.log('Ratings processed:', migrated);
    console.log('Notes updated:', allNotes.length);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

migrateRatings();
