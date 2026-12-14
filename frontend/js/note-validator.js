import { Catalog } from "./catalog.js";

export const MAX_PDF_BYTES = 10 * 1024 * 1024;

// Checks the upload / edit form before anything is sent to the server.
export class NoteValidator {
  constructor(form, { fileRequired = true } = {}) {
    this.form = form;
    this.fileRequired = fileRequired;
    this.fields = [...form.querySelectorAll("input, select, textarea")];
    for (const field of this.fields) {
      field.addEventListener(field.type === "file" || field.tagName === "SELECT" ? "change" : "input", () => {
        // Files are checked as soon as one is picked; other fields just clear their error.
        this.setError(field, field.type === "file" && field.files.length ? this.messageFor(field) : "");
      });
    }
  }

  setError(field, message = "") {
    const output = document.getElementById(field.id + "-error");
    if (!output) return;
    output.textContent = message;
    output.hidden = !message;
    if (message) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
  }

  validate() {
    let firstInvalid = null;
    for (const field of this.fields) {
      const message = this.messageFor(field);
      this.setError(field, message);
      if (message && !firstInvalid) firstInvalid = field;
    }
    firstInvalid?.focus();
    return !firstInvalid;
  }

  messageFor(field) {
    const { elements } = this.form;
    const value = field.type === "file" ? "" : field.value.trim();
    switch (field.name) {
      case "title":
        if (!value) return "Enter a title for the summary.";
        if (value.length < 3) return "Use at least 3 characters.";
        if (value.length > 120) return "Use 120 characters or fewer.";
        return "";
      case "major":
        if (!value) return "Select an academic major.";
        return Catalog.hasMajor(value) ? "" : "Select a major from the list.";
      case "course":
        if (!value) return "Select a course.";
        return Catalog.hasCourse(elements.major.value, value) ? "" : "Select a course for the chosen major.";
      case "description":
        if (!value) return "Describe the topics or chapters this summary covers.";
        if (value.length < 10) return "Use at least 10 characters.";
        if (value.length > 600) return "Use 600 characters or fewer.";
        return "";
      case "file":
        return this.fileMessage(field.files[0]);
      default:
        return "";
    }
  }

  fileMessage(file) {
    if (!file) return this.fileRequired ? "Choose a PDF file to upload." : "";
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) return "Only PDF files can be uploaded.";
    if (file.size === 0) return "The selected file is empty.";
    if (file.size > MAX_PDF_BYTES) return "The PDF must be 10 MB or smaller.";
    return "";
  }
}
