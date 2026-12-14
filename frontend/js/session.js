import { showFeedback } from "./ui.js";

export class AuthGuard {
  #pending;
  #user;

  constructor(auth, onReady) {
    this.auth = auth;
    this.onReady = onReady;
    this.panel = document.getElementById("session-panel");
    this.message = document.getElementById("session-message");
    this.retry = document.getElementById("session-retry");
    this.header = document.getElementById("site-header");
    this.main = document.getElementById("main");
    this.retry.addEventListener("click", () => this.check());
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) this.check();
    });
  }

  check() {
    if (this.#pending) return this.#pending;
    this.#pending = this.verify().finally(() => { this.#pending = null; });
    return this.#pending;
  }

  async verify() {
    this.panel.hidden = false;
    this.header.hidden = true;
    this.main.hidden = true;
    this.retry.hidden = true;
    this.message.textContent = "Checking your session…";

    let user;
    try {
      user = await this.auth.currentUser();
    } catch (error) {
      if (error.status === 401) {
        this.expire();
      } else {
        this.message.textContent = error.status === 403
          ? "You do not have permission to open this page."
          : "Could not verify your session. Try again.";
        this.retry.hidden = false;
      }
      return null;
    }

    if (this.#user && this.#user.id !== user.id) {
      location.reload();
      return null;
    }
    const firstCheck = !this.#user;
    this.#user = user;
    this.panel.hidden = true;
    this.header.hidden = false;
    this.main.hidden = false;
    if (firstCheck) this.onReady(user);
    return user;
  }

  expire() {
    this.header.hidden = true;
    this.main.hidden = true;
    this.panel.hidden = false;
    this.message.textContent = "Please sign in to continue.";
    location.replace("login.html?reason=session");
  }
}

export class Navbar {
  constructor(user, onLogout) {
    const header = document.getElementById("site-header");
    // Markup is constant. User-supplied values are set as text below.
    header.innerHTML = `
      <nav class="container site-container site-nav" aria-label="Main navigation">
        <a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true"><i></i><i></i></span>NoteShare</a>
        <div class="nav-links">
          <a href="index.html" data-nav="browse">Browse notes</a>
          <a href="upload.html" data-nav="upload">Upload summary</a>
        </div>
        <div class="user-area">
          <span class="nav-name" id="account-name"></span>
          <button class="btn btn-outline-primary" id="logout-button" type="button">Log out</button>
        </div>
      </nav>
      <div class="container site-container nav-feedback" id="nav-feedback-area" hidden>
        <p class="alert" id="logout-feedback" role="status"></p>
      </div>`;
    header.querySelector(".nav-name").textContent = user.fullName;
    const current = [...header.querySelectorAll("[data-nav]")]
      .find((link) => link.dataset.nav === document.body.dataset.page);
    current?.setAttribute("aria-current", "page");
    this.button = header.querySelector("#logout-button");
    this.feedback = header.querySelector("#logout-feedback");
    this.feedbackArea = header.querySelector("#nav-feedback-area");
    this.button.addEventListener("click", () => this.logout(onLogout));
  }

  async logout(onLogout) {
    if (this.button.disabled) return;
    this.button.disabled = true;
    this.button.textContent = "Logging out…";
    this.feedbackArea.hidden = true;
    try {
      await onLogout();
    } catch (error) {
      if (error.status === 401) return;
      const message = error.status === 403
        ? "Logout was denied. Refresh the page and try again."
        : "Could not log out. Check your connection and try again.";
      showFeedback(this.feedback, message);
      this.feedbackArea.hidden = false;
      this.button.disabled = false;
      this.button.textContent = "Log out";
    }
  }
}
