const mongoose = require('mongoose');

const ratingSchema = new mongoose.Schema(
  {
    note: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Note',
      required: true,
    },

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    stars: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be a whole number from 1 to 5.',
      },
    },
  },
  { timestamps: true }
);

// Prevent a user from rating the same note more than once.
ratingSchema.index({ note: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('Rating', ratingSchema);