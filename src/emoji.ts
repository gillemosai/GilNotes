// Seletor de emojis embutido, com busca em português, recentes e tons de pele.
import "emoji-picker-element";
import type { Picker } from "emoji-picker-element";
import ptBR from "emoji-picker-element/i18n/pt_BR";
import dataUrl from "emoji-picker-element-data/pt/cldr/data.json?url";

let picker: Picker | null = null;
let onPick: ((emoji: string) => void) | null = null;

function closeOnOutside(ev: MouseEvent) {
  const pop = document.getElementById("emoji-pop");
  const target = ev.target as Node;
  if (pop && !pop.contains(target) && !(target as HTMLElement).closest?.("[data-emoji-btn]")) closeEmoji();
}

export function closeEmoji() {
  document.getElementById("emoji-pop")?.classList.remove("open");
  document.removeEventListener("mousedown", closeOnOutside);
}

export function toggleEmoji(cb: (emoji: string) => void) {
  onPick = cb;
  let pop = document.getElementById("emoji-pop");
  if (!pop) {
    pop = document.createElement("div");
    pop.id = "emoji-pop";
    picker = document.createElement("emoji-picker") as Picker;
    picker.i18n = ptBR;
    picker.locale = "pt";
    picker.dataSource = dataUrl;
    picker.addEventListener("emoji-click", (ev) => {
      const unicode = ev.detail.unicode;
      if (unicode) onPick?.(unicode);
    });
    pop.appendChild(picker);
    document.body.appendChild(pop);
  }
  if (pop.classList.toggle("open")) {
    document.addEventListener("mousedown", closeOnOutside);
    setTimeout(() => (picker?.shadowRoot?.querySelector("input") as HTMLInputElement | null)?.focus(), 50);
  } else {
    closeEmoji();
  }
}
