
function ratingSummary(note) {
  const count = note.ratingsCount || 0;
  const average = count
    ? Math.round((note.avgRating || 0) * 10) / 10
    : null;

  return {
    averageRating: average,
    ratingCount: count,
  };
}

function toClient(note) {
  return {
    id: String(note._id),
    title: note.title,
    major: note.major,
    course: note.course,
    description: note.description,

    fileName: note.file?.name || null,

    createdAt: note.createdAt,

    uploader: {
      id: String(note.uploader?._id || note.uploader),
      fullName: note.uploader?.fullName || '',
    },

    ...ratingSummary(note),
  };
}

const userToClient = (user) => ({
  id: String(user._id),
  fullName: user.fullName,
  email: user.email,
});

module.exports = {
  toClient,
  ratingSummary,
  userToClient,
};

