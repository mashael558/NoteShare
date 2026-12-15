const mongoose = require('mongoose');

// One rating = one student + a value from 1 to 5. A student has at most one rating per summary.
const ratingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    value: { type: Number, required: true, min: 1, max: 5 },
  },
  { _id: false }
);

const noteSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    major: { type: String, required: true, trim: true },
    course: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 600 },
    uploader: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    // The PDF itself is stored in MongoDB. "data" is not loaded unless asked for
    // (select: false), so listing summaries stays fast.
    file: {
      name: { type: String, required: true },
      size: { type: Number, required: true },
      data: { type: Buffer, required: true, select: false },
    },

    ratings: { type: [ratingSchema], default: [] },
  },
  { timestamps: true }
);

noteSchema.index({ major: 1, course: 1 });

module.exports = mongoose.model('Note', noteSchema);
