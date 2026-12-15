// Turns database documents into the JSON the frontend expects
// (the field names match frontend/js/notes-api.js and api.js).

function ratingSummary(note) {
  const ratings = note.ratings || [];
  const count = ratings.length;
  const average = count
    ? Math.round((ratings.reduce((sum, r) => sum + r.value, 0) / count) * 10) / 10
    : null; // null = "Not yet rated"
  return { averageRating: average, ratingCount: count };
}

// note.uploader must be populated with { fullName }.
function toClient(note) {
  return {
    id: String(note._id),
    title: note.title,
    major: note.major,
    course: note.course,
    description: note.description,
    fileName: note.file && note.file.name,
    createdAt: note.createdAt,
    uploader: { id: String(note.uploader._id), fullName: note.uploader.fullName },
    ...ratingSummary(note),
  };
}

const userToClient = (user) => ({
  id: String(user._id),
  fullName: user.fullName,
  email: user.email,
});

module.exports = { toClient, ratingSummary, userToClient };
