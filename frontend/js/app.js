import { ApiClient, AuthService } from "./api.js";
import { AuthForm } from "./auth-form.js";
import { AuthGuard, Navbar } from "./session.js";
import { setupFileInfo, showFeedback } from "./ui.js";

let guard;
export const api = new ApiClient(() => guard?.expire());
const auth = new AuthService(api);

function protectedPageReady(user) {
  new Navbar(user, async () => {
    await auth.logout();
    location.replace("login.html?reason=logout");
  });
  setupFileInfo();
  document.dispatchEvent(new CustomEvent("noteshare:ready", {
    detail: { user, page: document.body.dataset.page }
  }));
}

async function checkPublicPage() {
  const reason = new URLSearchParams(location.search).get("reason");
  const feedback = document.getElementById("auth-feedback");
  if (reason === "session") {
    showFeedback(feedback, "Your session is unavailable. Sign in to continue.", "info");
  } else if (reason === "logout") {
    showFeedback(feedback, "You have been signed out.", "success");
  }

  try {
    const user = await auth.currentUser();
    location.replace("index.html");
    return user;
  } catch {
    // Public pages stay usable when no authenticated session has been verified.
    return null;
  }
}

if (document.body.hasAttribute("data-protected")) {
  guard = new AuthGuard(auth, protectedPageReady);
}
export const authReady = guard ? guard.check() : checkPublicPage();
if (!guard) new AuthForm(auth, authReady);
