import "./styles.css";
import { mountNote } from "./note";
import { mountSettings } from "./settings-view";

const params = new URLSearchParams(location.search);
const root = document.getElementById("app")!;
const noteId = params.get("note");

if (noteId) {
  mountNote(root, noteId);
} else if (params.get("view") === "settings") {
  mountSettings(root);
} else {
  root.textContent = "GilNotes";
}
