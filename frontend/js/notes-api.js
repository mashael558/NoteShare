// Main features — REST API layer for summaries (notes).
// Uses the shared ApiClient from api.js, so the session cookie, CSRF token
// and 401 handling stay in one place.

const base = "/api/notes";

export const noteRoutes = Object.freeze({
  list: base,
  one: (id) => base + "/" + encodeURIComponent(id),
  file: (id) => base + "/" + encodeURIComponent(id) + "/file",
  ratings: (id) => base + "/" + encodeURIComponent(id) + "/ratings"
});

// One summary as the website uses it. Accepts MongoDB's `_id` as well as `id`.
export class Note {
  constructor(data = {}) {
    this.id = String(data.id ?? data._id ?? "");
    this.title = String(data.title ?? "");
    this.major = String(data.major ?? "");
    this.course = String(data.course ?? "");
    this.description = String(data.description ?? "");
    this.fileName = data.fileName ? String(data.fileName) : "";
    this.createdAt = data.createdAt ?? null;
    this.uploader = data.uploader ? {
      id: String(data.uploader.id ?? data.uploader._id ?? ""),
      fullName: String(data.uploader.fullName ?? "")
    } : null;
    this.setRating(data.averageRating, data.ratingCount);
  }

  setRating(average, count) {
    this.averageRating = Number.isFinite(average) ? average : null;
    this.ratingCount = Number.isInteger(count) ? count : 0;
  }

  isOwnedBy(user) {
    return Boolean(user?.id) && this.uploader?.id === user.id;
  }

  downloadName() {
    if (this.fileName) return this.fileName;
    const slug = this.title.trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
    return (slug || "summary") + ".pdf";
  }
}

export class NotesService {
  constructor(api) {
    this.api = api;
  }

  // GET /api/notes?q=&major=&course=&mine=true
  async list({ q = "", major = "", course = "", mine = false } = {}) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (major) params.set("major", major);
    if (course) params.set("course", course);
    if (mine) params.set("mine", "true");
    const query = params.toString();
    const data = await this.api.request(noteRoutes.list + (query ? "?" + query : ""));
    return Array.isArray(data?.notes) ? data.notes.map((note) => new Note(note)) : [];
  }

  // GET /api/notes/:id
  async get(id) {
    const data = await this.api.request(noteRoutes.one(id));
    return new Note(data.note);
  }

  // POST /api/notes  (multipart/form-data: title, major, course, description, file)
  async create(formData) {
    const data = await this.api.request(noteRoutes.list, { method: "POST", body: formData });
    return new Note(data.note);
  }

  // PUT /api/notes/:id  (multipart/form-data; file is optional when editing)
  async update(id, formData) {
    const data = await this.api.request(noteRoutes.one(id), { method: "PUT", body: formData });
    return new Note(data.note);
  }

  // DELETE /api/notes/:id
  remove(id) {
    return this.api.request(noteRoutes.one(id), { method: "DELETE" });
  }

  // GET /api/notes/:id/file  → PDF
  download(id) {
    return this.api.request(noteRoutes.file(id), { responseType: "blob" });
  }

  // POST /api/notes/:id/ratings  { rating: 1-5 }  → { averageRating, ratingCount }
  rate(id, rating) {
    return this.api.request(noteRoutes.ratings(id), { method: "POST", json: { rating } });
  }
}
