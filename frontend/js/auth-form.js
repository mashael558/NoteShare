import { showFeedback } from "./ui.js";

class FormValidator {
  constructor(form) {
    this.form = form;
    this.fields = [...form.querySelectorAll("input")];
    for (const field of this.fields) {
      field.addEventListener("input", () => {
        this.setError(field);
        if (field.name === "password" && form.elements.confirmPassword) {
          this.setError(form.elements.confirmPassword);
        }
      });
    }
  }

  setError(field, message = "") {
    const feedback = document.getElementById(field.id + "-error");
    feedback.textContent = message;
    feedback.hidden = !message;
    if (message) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
  }

  validate() {
    let firstInvalid;
    for (const field of this.fields) {
      const message = this.messageFor(field);
      this.setError(field, message);
      if (message && !firstInvalid) firstInvalid = field;
    }
    firstInvalid?.focus();
    return !firstInvalid;
  }

  messageFor(field) {
    const value = field.name.toLowerCase().includes("password") ? field.value : field.value.trim();
    if (!value) return "Enter your " + field.labels[0].textContent.toLowerCase() + ".";
    if (field.validity.typeMismatch) return "Enter a valid email address.";
    if (field.minLength > 0 && value.length < field.minLength) {
      return "Use at least " + field.minLength + " characters.";
    }
    if (field.name === "confirmPassword" && value !== this.form.elements.password.value) {
      return "Passwords must match.";
    }
    return "";
  }
}

export class AuthForm {
  #busy = false;
  #complete = false;

  constructor(service, sessionCheck) {
    this.service = service;
    this.sessionCheck = sessionCheck;
    this.form = document.getElementById("auth-form");
    this.button = document.getElementById("auth-submit");
    this.feedback = document.getElementById("auth-feedback");
    this.feedback.tabIndex = -1;
    this.registering = document.body.dataset.page === "register";
    this.validator = new FormValidator(this.form);
    this.form.noValidate = true;
    this.form.addEventListener("submit", (event) => this.submit(event));
    for (const toggle of this.form.querySelectorAll("[data-password-toggle]")) {
      const field = document.getElementById(toggle.dataset.passwordToggle);
      toggle.addEventListener("click", () => {
        const reveal = field.type === "password";
        field.type = reveal ? "text" : "password";
        toggle.textContent = reveal ? "Hide" : "Show";
        toggle.setAttribute("aria-label", toggle.textContent + " " + field.labels[0].textContent.toLowerCase());
      });
    }
    this.button.disabled = false;
  }

  async submit(event) {
    event.preventDefault();
    if (this.#busy || this.#complete) return;
    showFeedback(this.feedback);
    if (!this.validator.validate()) return;

    const fields = this.form.elements;
    const payload = { email: fields.email.value.trim(), password: fields.password.value };
    if (this.registering) payload.fullName = fields.fullName.value.trim();
    const idleLabel = this.button.textContent;
    this.#busy = true;
    this.button.disabled = true;
    this.button.textContent = this.registering ? "Creating account…" : "Signing in…";
    this.form.setAttribute("aria-busy", "true");

    try {
      const existingSession = await this.sessionCheck;
      if (existingSession) {
        this.#complete = true;
        return;
      }
      if (this.registering) {
        await this.service.register(payload);
        this.#complete = true;
        this.reset();
        showFeedback(this.feedback, "Account created. Use the Sign in link below.", "success");
        this.feedback.focus();
      } else {
        await this.service.login(payload);
        this.#complete = true;
        this.reset();
        location.replace("index.html");
      }
    } catch (error) {
      showFeedback(this.feedback, this.errorMessage(error));
      this.feedback.focus();
    } finally {
      this.#busy = false;
      this.form.removeAttribute("aria-busy");
      this.button.disabled = this.#complete;
      this.button.textContent = idleLabel;
    }
  }

  reset() {
    this.form.reset();
    for (const toggle of this.form.querySelectorAll("[data-password-toggle]")) {
      if (document.getElementById(toggle.dataset.passwordToggle).type === "text") toggle.click();
    }
  }

  errorMessage(error) {
    if (error.code === "PREVIEW_ONLY") return "Authentication is unavailable in the development preview.";
    if (error.status === 401 && !this.registering) return "The email or password is incorrect.";
    if (error.status === 409 && this.registering) return "An account already exists with this email. Sign in to continue.";
    if (error.status === 403) return "This request was denied. Reload the page and try again.";
    if (error.status === 400 || error.status === 422) return "Review the form details and try again.";
    if (error.status === 429) return "Too many attempts. Wait a moment and try again.";
    if (error.status === 0) return "Could not reach NoteShare. Check your connection and try again.";
    return "NoteShare could not complete your request. Try again shortly.";
  }
}
