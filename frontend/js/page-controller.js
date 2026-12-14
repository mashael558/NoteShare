import { showFeedback } from "./ui.js";

// Base class for the three feature pages (browse, upload, details).
// Each subclass implements start(); shared helpers live here.
export class PageController {
  constructor(user, notes) {
    if (new.target === PageController) throw new TypeError("PageController is abstract.");
    this.user = user;
    this.notes = notes;
  }

  start() {
    throw new Error(this.constructor.name + " must implement start().");
  }

  el(id) {
    return document.getElementById(id);
  }

  show(id, visible = true) {
    this.el(id).hidden = !visible;
  }

  feedback(id, message = "", kind = "danger") {
    showFeedback(this.el(id), message, kind);
  }

  query(name) {
    return new URLSearchParams(location.search).get(name) ?? "";
  }

  // Custom events let separate parts of a page talk without knowing each other.
  emit(name, detail = {}) {
    document.dispatchEvent(new CustomEvent("noteshare:" + name, { detail }));
  }

  errorMessage(error, fallback) {
    switch (error?.status) {
      case 0: return "Could not reach NoteShare. Check your connection and try again.";
      case 400:
      case 422: return "Some details were not accepted. Review them and try again.";
      case 403: return "You do not have permission to do that.";
      case 404: return "This summary could not be found. It may have been deleted.";
      case 409: return "This action was already completed.";
      case 413: return "The PDF is too large to upload.";
      case 429: return "Too many requests. Wait a moment and try again.";
      default: return fallback;
    }
  }
}
