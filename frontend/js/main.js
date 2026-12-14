// Entry point for the main features. app.js checks the session first, then
// fires "noteshare:ready"; this file starts the right page controller.
import { api, authReady } from "./app.js";
import { NotesService } from "./notes-api.js";
import { BrowsePage } from "./browse-page.js";
import { UploadPage } from "./upload-page.js";
import { DetailsPage } from "./details-page.js";

const pages = { browse: BrowsePage, upload: UploadPage, details: DetailsPage };
const notes = new NotesService(api);
let started = false;

function startPage(user) {
  const Page = pages[document.body.dataset.page];
  if (started || !user || !Page) return;
  started = true;
  new Page(user, notes).start();
}

document.addEventListener("noteshare:ready", (event) => startPage(event.detail.user));
// In case the ready event fired before this module finished loading.
authReady.then(startPage);
