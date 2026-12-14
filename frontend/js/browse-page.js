import { renderSummaryCards } from "./ui.js";
import { Catalog, fillSelect } from "./catalog.js";
import { PageController } from "./page-controller.js";

// Search box, major/course filters and "My summaries only".
// Announces changes with a custom event instead of loading notes itself.
export class FilterBar {
  #timer = null;

  constructor(form, initial = {}) {
    this.form = form;
    const { q, major, course, mine } = form.elements;
    Object.assign(this, { search: q, major, course, mine });

    fillSelect(this.major, Catalog.majors(), initial.major ?? "");
    this.search.value = initial.q ?? "";
    this.mine.checked = Boolean(initial.mine);
    this.updateCourses(initial.course ?? "");

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.changed();
    });
    // Wait until the student stops typing (callback passed to setTimeout).
    this.search.addEventListener("input", () => this.debounce(() => this.changed(), 400));
    this.major.addEventListener("change", () => {
      this.updateCourses();
      this.changed();
    });
    this.course.addEventListener("change", () => this.changed());
    this.mine.addEventListener("change", () => this.changed());
  }

  updateCourses(keep = this.course.value) {
    fillSelect(this.course, Catalog.courses(this.major.value), keep);
  }

  values() {
    return {
      q: this.search.value.trim(),
      major: this.major.value,
      course: this.course.value,
      mine: this.mine.checked
    };
  }

  debounce(callback, delay) {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(callback, delay);
  }

  changed() {
    clearTimeout(this.#timer);
    this.form.dispatchEvent(new CustomEvent("filters-change", { detail: this.values() }));
  }

  enable() {
    this.form.querySelector("fieldset").disabled = false;
  }
}

export class BrowsePage extends PageController {
  #requestId = 0;

  start() {
    const form = this.el("browse-form");
    this.filters = new FilterBar(form, {
      q: this.query("q"),
      major: this.query("major"),
      course: this.query("course"),
      mine: this.query("mine") === "true"
    });
    form.addEventListener("filters-change", (event) => this.load(event.detail));

    if (this.query("status") === "deleted") {
      this.feedback("browse-feedback", "The summary was deleted.", "success");
    }
    this.show("browse-unavailable", false);
    this.filters.enable();
    this.load(this.filters.values());
  }

  async load(filters) {
    // Only the newest request may update the page (older, slower ones are ignored).
    const requestId = ++this.#requestId;
    this.rememberFilters(filters);
    this.show("browse-loading");
    this.show("browse-empty", false);
    this.show("browse-error", false);
    this.show("results-count", false);

    try {
      const notes = await this.notes.list(filters);
      if (requestId !== this.#requestId) return;
      renderSummaryCards(notes);
      const count = this.el("results-count");
      count.textContent = notes.length === 1 ? "1 summary" : notes.length + " summaries";
      count.hidden = notes.length === 0;
      this.show("browse-empty", notes.length === 0);
      this.emit("notes-loaded", { count: notes.length, filters });
    } catch (error) {
      if (requestId !== this.#requestId) return;
      this.el("summary-list").replaceChildren();
      this.feedback("browse-error", this.errorMessage(error, "Summaries could not be loaded. Try again."));
    } finally {
      if (requestId === this.#requestId) this.show("browse-loading", false);
    }
  }

  // Keeps the filters in the address bar so a refresh or shared link shows the same results.
  rememberFilters({ q, major, course, mine }) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (major) params.set("major", major);
    if (course) params.set("course", course);
    if (mine) params.set("mine", "true");
    const query = params.toString();
    history.replaceState(null, "", location.pathname + (query ? "?" + query : ""));
  }
}
