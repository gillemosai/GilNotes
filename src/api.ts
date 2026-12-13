// Ponte tipada entre a interface e o núcleo em Rust.
import { invoke } from "@tauri-apps/api/core";
import type { JSONContent } from "@tiptap/core";

export interface Note {
  id: string;
  content: JSONContent | null;
  color: string;
  x: number | null;
  y: number | null;
  width: number;
  height: number;
  alwaysOnTop: boolean;
  open: boolean;
  createdAt: number;
  updatedAt: number;
  lastUsedAt: number;
}

export interface Settings {
  defaultColor: string;
  fontFamily: string;
  fontSize: number;
  imageWidthPercent: number;
  imagesFollowNote: boolean;
  newNotesOnTop: boolean;
  hideFromTaskbar: boolean;
  theme: "system" | "light" | "dark";
  showToolbar: boolean;
  linuxCompatMode: boolean;
}

export interface SessionInfo {
  os: string;
  wayland: boolean;
  compat: boolean;
  desktop: string;
}

export const api = {
  getNote: (id: string) => invoke<Note>("get_note", { id }),
  saveNote: (note: Note) => invoke<void>("save_note", { note }),
  newNote: () => invoke<Note>("new_note"),
  listNotes: () => invoke<Note[]>("list_notes"),
  openNote: (id: string) => invoke<void>("open_note", { id }),
  openNotesList: () => invoke<void>("open_notes_list"),
  hideNote: (id: string) => invoke<void>("hide_note", { id }),
  deleteNote: (id: string) => invoke<void>("delete_note", { id }),
  setAlwaysOnTop: (id: string, value: boolean) => invoke<void>("set_always_on_top", { id, value }),
  saveImage: (bytes: Uint8Array, ext: string) =>
    invoke<string>("save_image", { bytes: Array.from(bytes), ext }),
  imagesDir: () => invoke<string>("images_dir"),
  getSettings: () => invoke<Settings>("get_settings"),
  saveSettings: (settings: Settings) => invoke<void>("save_settings", { settings }),
  openSettings: () => invoke<void>("open_settings"),
  sessionInfo: () => invoke<SessionInfo>("session_info"),
};

export const NOTE_COLORS = [
  { name: "Amarelo", value: "#fff3a3" },
  { name: "Rosa", value: "#ffc8dd" },
  { name: "Verde", value: "#c8f7c5" },
  { name: "Azul", value: "#bde0fe" },
  { name: "Lilás", value: "#e0c3fc" },
  { name: "Laranja", value: "#ffd6a5" },
  { name: "Branco", value: "#ffffff" },
  { name: "Grafite", value: "#2b2d31" },
];

export const FONTS = [
  { name: "Padrão do sistema", value: "system-ui" },
  { name: "Sans", value: "'Noto Sans', 'Segoe UI', Cantarell, sans-serif" },
  { name: "Serifa", value: "Georgia, 'Noto Serif', serif" },
  { name: "Mono", value: "'JetBrains Mono', 'Cascadia Code', 'Noto Sans Mono', monospace" },
  { name: "Manuscrita", value: "'Comic Neue', 'Comic Sans MS', 'Segoe Print', cursive" },
];

export const FONT_SIZES = [10, 12, 14, 15, 16, 18, 20, 24, 28, 32, 40, 48];

/** Escolhe texto claro ou escuro conforme a cor de fundo. */
export function isDark(hex: string): boolean {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

export function applyTheme(theme: Settings["theme"]) {
  document.documentElement.dataset.theme = theme;
}
