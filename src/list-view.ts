// Janela "Notas": lista de todas as notas, da usada mais recentemente para a mais antiga.
import type { JSONContent } from "@tiptap/core";
import { listen } from "@tauri-apps/api/event";
import { api, applyTheme, isDark, type Note, type Settings } from "./api";
import { icons } from "./icons";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Minúsculas e sem acento, para a busca. */
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Texto simples do JSON do TipTap (parágrafos e quebras viram linhas). */
function plainText(node: JSONContent | null): string {
  let out = "";
  const walk = (n: JSONContent) => {
    if (n.type === "text") out += n.text ?? "";
    else if (n.type === "hardBreak") out += "\n";
    n.content?.forEach(walk);
    if (n.type && n.type !== "doc" && n.type !== "text" && n.type !== "hardBreak" && n.type !== "image" && !out.endsWith("\n")) out += "\n";
  };
  if (node) walk(node);
  return out.replace(/\n{2,}/g, "\n").trim();
}

function hasImage(node: JSONContent | null): boolean {
  if (!node) return false;
  return node.type === "image" || (node.content?.some(hasImage) ?? false);
}

/** Hoje: "HH:MM"; antes de hoje: "dd/mm". */
function shortTime(note: Note): string {
  const secs = note.lastUsedAt || note.updatedAt || note.createdAt;
  const d = new Date(secs * 1000);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

export async function mountList(root: HTMLElement) {
  const settings = await api.getSettings();
  applyTheme(settings.theme);

  root.innerHTML = `
    <div class="list">
      <div class="list-head">
        <button type="button" data-act="new" title="Nova nota">${icons.plus}</button>
        <button type="button" data-act="settings" title="Configurações">${icons.gear}</button>
      </div>
      <h1>Notas</h1>
      <label class="list-search">${icons.search}<input type="search" placeholder="Pesquisar…" /></label>
      <div class="list-cards"></div>
    </div>`;

  const cardsEl = root.querySelector<HTMLDivElement>(".list-cards")!;
  const searchEl = root.querySelector<HTMLInputElement>(".list-search input")!;
  let notes: Note[] = [];

  const render = () => {
    const q = norm(searchEl.value.trim());
    const items = notes
      .map((n) => ({ n, text: plainText(n.content) }))
      .filter(({ text }) => !q || norm(text).includes(q));
    if (!items.length) {
      cardsEl.innerHTML = `<p class="list-empty">${
        notes.length ? "Nenhuma nota encontrada." : "Nenhuma nota ainda. Clique em + para criar."
      }</p>`;
      return;
    }
    cardsEl.innerHTML = items
      .map(({ n, text }) => {
        const body = text
          ? `<p class="card-text">${esc(text)}</p>`
          : hasImage(n.content)
            ? `<p class="card-text">🖼 Imagem</p>`
            : `<p class="card-text empty">Nota vazia</p>`;
        return `<div class="card${isDark(n.color) ? " dark" : ""}${n.open ? " open" : ""}" data-id="${esc(n.id)}" style="background:${esc(n.color)}">
          <span class="card-time">${n.open ? '<i class="card-dot" title="Aberta na tela"></i>' : ""}${shortTime(n)}</span>
          ${body}
          <button type="button" class="card-del" data-act="ask" title="Apagar nota">${icons.trash}</button>
          <div class="card-confirm"><span>Apagar esta nota?</span>
            <button type="button" data-act="yes">Sim</button><button type="button" data-act="no">Não</button></div>
        </div>`;
      })
      .join("");
  };

  const refresh = async () => {
    notes = await api.listNotes();
    render();
  };

  searchEl.addEventListener("input", render);

  root.addEventListener("click", (e) => {
    const target = e.target as HTMLElement;
    const act = target.closest<HTMLElement>("[data-act]");
    const card = target.closest<HTMLElement>(".card");
    if (act && !card) {
      if (act.dataset.act === "new") void api.newNote();
      else if (act.dataset.act === "settings") void api.openSettings();
      return;
    }
    if (!card) return;
    const id = card.dataset.id!;
    switch (act?.dataset.act) {
      case "ask":
        card.classList.add("confirming");
        break;
      case "no":
        card.classList.remove("confirming");
        break;
      case "yes":
        void api.deleteNote(id);
        break;
      default:
        // Clique no cartão (fora dos botões) abre a nota.
        if (!card.classList.contains("confirming")) void api.openNote(id);
    }
  });

  let timer: number | undefined;
  await listen("notes-changed", () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => void refresh(), 150);
  });
  await listen<Settings>("settings-changed", (ev) => applyTheme(ev.payload.theme));

  await refresh();
}
