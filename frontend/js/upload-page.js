import { Catalog, fillSelect } from "./catalog.js";
import { NoteValidator } from "./note-validator.js";
import { PageController } from "./page-controller.js";

// Upload a new summary, or edit one (upload.html?id=...).
export class UploadPage extends PageController {
  #busy = false;

  async start() {
    this.form = this.el("upload-form");
    this.fieldset = this.el("upload-fields");
    this.button = this.el("publish-button");
    this.editId = this.query("id");
    this.el("upload-feedback").tabIndex = -1;
    const { major, course, file } = this.form.elements;

    fillSelect(major, Catalog.majors(), "");
    fillSelect(course, Catalog.courses(major.value), "");
    major.addEventListener("change", () => fillSelect(course, Catalog.courses(major.value)));

    if (this.editId && !(await this.loadForEdit())) return;

    file.required = !this.editId;
    this.validator = new NoteValidator(this.form, { fileRequired: !this.editId });
    this.form.noValidate = true;
    this.form.addEventListener("submit", (event) => this.submit(event));
    this.show("upload-unavailable", false);
    this.fieldset.disabled = false;
    this.button.disabled = false;
  }

  async loadForEdit() {
    this.el("upload-title").textContent = "Edit summary";
    this.el("upload-intro").textContent = "Update the details. Choose a new PDF only if you want to replace the file.";
    this.el("summary-file-hint").textContent = "Accepted format: PDF. Leave empty to keep the current file.";
    this.button.textContent = "Save changes";
    this.el("upload-cancel").href = "details.html?id=" + encodeURIComponent(this.editId);
    document.title = "Edit summary | NoteShare";

    let note;
    try {
      note = await this.notes.get(this.editId);
    } catch (error) {
      this.feedback("upload-feedback", this.errorMessage(error, "The summary could not be loaded. Try again."));
      return false;
    }
    if (!note.isOwnedBy(this.user)) {
      this.feedback("upload-feedback", "You can only edit summaries you uploaded.");
      return false;
    }

    const { title, major, course, description } = this.form.elements;
    title.value = note.title;
    major.value = Catalog.hasMajor(note.major) ? note.major : "";
    fillSelect(course, Catalog.courses(major.value), note.course);
    description.value = note.description;
    if (note.fileName) this.el("summary-file-hint").textContent += " Current file: " + note.fileName;
    return true;
  }

  async submit(event) {
    event.preventDefault();
    if (this.#busy) return;
    this.feedback("upload-feedback");
    if (!this.validator.validate()) return;

    // Build the request before the fieldset is disabled (disabled fields are skipped).
    const data = new FormData(this.form);
    for (const name of ["title", "description"]) data.set(name, data.get(name).trim());
    if (!this.form.elements.file.files.length) data.delete("file");

    this.setBusy(true);
    try {
      const note = this.editId
        ? await this.notes.update(this.editId, data)
        : await this.notes.create(data);
      this.emit("note-saved", { note, created: !this.editId });
      location.assign("details.html?id=" + encodeURIComponent(note.id || this.editId) +
        "&status=" + (this.editId ? "updated" : "created"));
    } catch (error) {
      this.setBusy(false);
      this.feedback("upload-feedback", this.errorMessage(error, "The summary could not be saved. Try again."));
      this.el("upload-feedback").focus();
    }
  }

  setBusy(busy) {
    this.#busy = busy;
    this.fieldset.disabled = busy;
    this.button.disabled = busy;
    this.show("upload-progress", busy);
    this.form.toggleAttribute("aria-busy", busy);
  }
}
