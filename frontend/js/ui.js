export function showFeedback(element, message = "", kind = "danger") {
  element.classList.remove("alert-danger", "alert-success", "alert-info");
  element.classList.add("alert-" + kind);
  element.textContent = message;
  element.hidden = !message;
}

function ratingText(average) {
  return Number.isFinite(average) ? average.toFixed(1) + " / 5" : "Not yet rated";
}

export function renderSummaryCards(notes) {
  const list = document.getElementById("summary-list");
  const template = document.getElementById("summary-card-template");
  const cards = notes.map((note) => {
    const card = template.content.cloneNode(true);
    for (const field of ["title", "course", "major", "description"]) {
      card.querySelector('[data-note="' + field + '"]').textContent = note[field];
    }
    card.querySelector('[data-note="rating"]').textContent = ratingText(note.averageRating);
    const uploader = card.querySelector('[data-note="uploader"]');
    uploader.hidden = !note.uploader?.fullName;
    uploader.textContent = note.uploader?.fullName ? "Shared by " + note.uploader.fullName : "";
    const link = card.querySelector('[data-note="link"]');
    link.href = "details.html?id=" + encodeURIComponent(note.id);
    link.setAttribute("aria-label", "View details for " + note.title);
    return card;
  });
  list.replaceChildren(...cards);
}

export function renderSummaryDetails(note, { canManage = false } = {}) {
  const fields = {
    title: note.title, course: note.course, major: note.major, description: note.description,
    uploader: note.uploader?.fullName ? "Shared by " + note.uploader.fullName : "",
    rating: ratingText(note.averageRating),
    "rating-count": Number.isInteger(note.ratingCount)
      ? "(" + note.ratingCount + (note.ratingCount === 1 ? " rating)" : " ratings)") : ""
  };
  for (const [key, value] of Object.entries(fields)) {
    document.getElementById("details-" + key).textContent = value;
  }
  const date = document.getElementById("details-date");
  const uploaded = new Date(note.createdAt ?? "");
  date.hidden = Number.isNaN(uploaded.getTime());
  if (!date.hidden) {
    date.dateTime = uploaded.toISOString();
    date.textContent = new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(uploaded);
  }
  const filename = document.getElementById("details-filename");
  filename.hidden = !note.fileName;
  filename.textContent = note.fileName ?? "";
  document.getElementById("owner-actions").hidden = !canManage;
  const editLink = document.getElementById("edit-summary");
  editLink.removeAttribute("href");
  if (canManage) editLink.href = "upload.html?id=" + encodeURIComponent(note.id);
  document.getElementById("details-unavailable").hidden = true;
  document.getElementById("summary-details").hidden = false;
}

export function setupFileInfo() {
  const input = document.getElementById("summary-file");
  if (!input) return;
  const output = document.getElementById("selected-file");
  const update = () => {
    const file = input.files[0];
    output.hidden = !file;
    output.textContent = file ? file.name + " · " + new Intl.NumberFormat("en", {
      style: "unit", unit: "kilobyte", maximumFractionDigits: 1
    }).format(file.size / 1000) : "";
  };
  input.addEventListener("change", update);
  input.form.addEventListener("reset", () => setTimeout(update, 0));
}
