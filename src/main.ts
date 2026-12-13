import "./styles.css";
import { mountNote } from "./note";
import { mountSettings } from "./settings-view";
import { mountList } from "./list-view";

const params = new URLSearchParams(location.search);
const root = document.getElementById("app")!;
const noteId = params.get("note");

if (noteId) {
  mountNote(root, noteId);
} else if (params.get("view") === "settings") {
  mountSettings(root);
} else if (params.get("view") === "list") {
  mountList(root);
} else {
  root.textContent = "GilNotes";
}
