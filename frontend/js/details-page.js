import { renderSummaryDetails, showFeedback } from "./ui.js";
import { PageController } from "./page-controller.js";

// The "Rate this summary" form. Sends the rating, then fires a "rated" event
// so the page can refresh the average without the form knowing about it.
export class RatingForm {
  #busy = false;

  constructor(form, notes, noteId) {
    this.form = form;
    this.notes = notes;
    this.noteId = noteId;
    this.fieldset = form.querySelector("fieldset");
    this.output = document.getElementById("rating-feedback");
    form.noValidate = true;
    form.addEventListener("submit", (event) => this.submit(event));
  }

  enable(enabled = true) {
    this.fieldset.disabled = !enabled;
  }

  async submit(event) {
    event.preventDefault();
    if (this.#busy) return;
    const rating = Number(this.form.elements.rating.value);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      showFeedback(this.output, "Choose a rating from 1 to 5 stars.");
      return;
    }

    this.#busy = true;
    this.enable(false);
    showFeedback(this.output);
    try {
      const result = await this.notes.rate(this.noteId, rating);
      showFeedback(this.output, "Thanks! Your " + rating + "-star rating was saved.", "success");
      this.form.dispatchEvent(new CustomEvent("rated", { detail: { rating, ...result } }));
    } catch (error) {
      const message = error.status === 403
        ? "You cannot rate this summary."
        : error.status === 0
          ? "Could not reach NoteShare. Check your connection and try again."
          : "Your rating could not be saved. Try again.";
      showFeedback(this.output, message);
    } finally {
      this.#busy = false;
      this.enable(true);
    }
  }
}

// The Bootstrap "Delete this summary?" dialog. Runs the onConfirm callback.
export class DeleteDialog {
  constructor(onConfirm) {
    this.onConfirm = onConfirm;
    this.button = document.getElementById("confirm-delete");
    this.output = document.getElementById("delete-feedback");
    this.button.addEventListener("click", () => this.confirm());
    document.getElementById("delete-modal")
      .addEventListener("hidden.bs.modal", () => showFeedback(this.output));
  }

  async confirm() {
    if (this.button.disabled) return;
    this.button.disabled = true;
    this.button.textContent = "Deleting…";
    showFeedback(this.output);
    try {
      await this.onConfirm();
    } catch (error) {
      showFeedback(this.output, error.message);
      this.button.disabled = false;
      this.button.textContent = "Delete summary";
    }
  }
}

export class DetailsPage extends PageController {
  async start() {
    const id = this.query("id");
    this.show("details-unavailable", false);
    if (!id) {
      this.feedback("details-error", "No summary was selected. Go back to Study notes and choose one.");
      return;
    }

    this.show("details-loading");
    try {
      this.note = await this.notes.get(id);
    } catch (error) {
      this.feedback("details-error", this.errorMessage(error, "The summary could not be loaded. Try again."));
      return;
    } finally {
      this.show("details-loading", false);
    }

    this.canManage = this.note.isOwnedBy(this.user);
    this.render();
    document.title = this.note.title + " | NoteShare";
    this.showStatus();
    this.setupDownload();
    this.setupRating();
    if (this.canManage) new DeleteDialog(() => this.deleteNote());
  }

  render() {
    renderSummaryDetails(this.note, { canManage: this.canManage });
  }

  showStatus() {
    const messages = { created: "Your summary was published.", updated: "Your changes were saved." };
    const message = messages[this.query("status")];
    if (!message) return;
    this.feedback("details-feedback", message, "success");
    // Remove ?status= so a refresh does not show the message again.
    history.replaceState(null, "", "details.html?id=" + encodeURIComponent(this.note.id));
  }

  setupDownload() {
    const button = this.el("download-button");
    button.disabled = false;
    button.addEventListener("click", async () => {
      button.disabled = true;
      button.textContent = "Downloading…";
      this.feedback("details-feedback");
      try {
        const pdf = await this.notes.download(this.note.id);
        const link = document.createElement("a");
        link.href = URL.createObjectURL(pdf);
        link.download = this.note.downloadName();
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      } catch (error) {
        this.feedback("details-feedback", this.errorMessage(error, "The PDF could not be downloaded. Try again."));
      } finally {
        button.disabled = false;
        button.textContent = "Download PDF";
      }
    });
  }

  setupRating() {
    const form = this.el("rating-form");
    if (this.canManage) {
      this.feedback("rating-feedback", "You cannot rate your own summary.", "info");
      return;
    }
    const rating = new RatingForm(form, this.notes, this.note.id);
    // Listen for the custom event and refresh the average rating shown on the page.
    form.addEventListener("rated", ({ detail }) => {
      this.note.setRating(detail.averageRating, detail.ratingCount);
      this.render();
      this.emit("note-rated", { id: this.note.id, rating: detail.rating });
    });
    rating.enable();
  }

  async deleteNote() {
    try {
      await this.notes.remove(this.note.id);
    } catch (error) {
      throw new Error(this.errorMessage(error, "The summary could not be deleted. Try again."));
    }
    this.emit("note-deleted", { id: this.note.id });
    location.replace("index.html?status=deleted");
  }
}
