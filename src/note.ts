// Janela de uma nota: barra de título, barra de formatação e editor.
import { Editor, type JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { TextStyleKit } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import { getCurrentWindow, LogicalPosition, LogicalSize } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import { api, applyTheme, FONT_SIZES, FONTS, isDark, NOTE_COLORS, type Note, type Settings } from "./api";
import { dehydrateImages, FileImage, fileToSrc, hydrateImages } from "./image-file";
import { closeEmoji, toggleEmoji } from "./emoji";
import { icons } from "./icons";

const IMAGE_EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
  "image/bmp": "bmp",
};

function debounce<T extends (...a: any[]) => void>(fn: T, ms: number) {
  let t: number | undefined;
  let pending: Parameters<T> | null = null;
  const run = (...args: Parameters<T>) => {
    clearTimeout(t);
    pending = args;
    t = window.setTimeout(() => {
      pending = null;
      fn(...args);
    }, ms);
  };
  /** Roda já a chamada pendente (se houver) e cancela o timer. */
  run.flush = () => {
    clearTimeout(t);
    if (pending) {
      const args = pending;
      pending = null;
      fn(...args);
    }
  };
  /** Descarta a chamada pendente. */
  run.cancel = () => {
    clearTimeout(t);
    pending = null;
  };
  return run;
}

function btn(name: string, title: string, icon: string, extra = "") {
  return `<button type="button" class="tb-btn" data-cmd="${name}" title="${title}" ${extra}>${icon}</button>`;
}

export async function mountNote(root: HTMLElement, id: string) {
  const win = getCurrentWindow();
  const [loaded, settings, imagesDir] = await Promise.all([api.getNote(id), api.getSettings(), api.imagesDir()]);
  let note: Note = loaded;
  let current: Settings = settings;
  applyTheme(current.theme);

  root.innerHTML = `
    <div class="note">
      <header class="titlebar" data-tauri-drag-region>
        ${btn("new", "Nova nota (Ctrl+N)", icons.plus)}
        ${btn("list", "Todas as notas", icons.notes)}
        <span class="spacer" data-tauri-drag-region></span>
        ${btn("toolbar", "Mostrar ou esconder formatação", icons.format)}
        ${btn("colors", "Cor da nota", icons.palette)}
        ${btn("pin", "Sempre no topo", icons.pin)}
        ${btn("settings", "Configurações", icons.gear)}
        ${btn("delete", "Apagar nota", icons.trash)}
        ${btn("hide", "Fechar (a nota fica guardada)", icons.close)}
      </header>
      <div class="color-row" hidden>
        ${NOTE_COLORS.map((c) => `<button type="button" class="swatch" data-color="${c.value}" title="${c.name}" style="background:${c.value}"></button>`).join("")}
      </div>
      <div class="toolbar">
        <div class="dd" data-dd="font">
          <button type="button" class="dd-btn" title="Fonte"><span class="dd-label"></span></button>
          <div class="dd-list" hidden>
            ${FONTS.map((f) => `<button type="button" class="dd-item" data-value="${f.value}" style="font-family:${f.value}">${f.name}</button>`).join("")}
          </div>
        </div>
        <div class="dd dd-size" data-dd="size">
          <button type="button" class="dd-btn" title="Tamanho da fonte (Ctrl+[ diminui, Ctrl+] aumenta)"><span class="dd-label"></span></button>
          <div class="dd-list" hidden>
            ${FONT_SIZES.map((n) => `<button type="button" class="dd-item" data-value="${n}">${n}</button>`).join("")}
          </div>
        </div>
        ${btn("bold", "Negrito (Ctrl+B)", "<b>B</b>")}
        ${btn("italic", "Itálico (Ctrl+I)", "<i>I</i>")}
        ${btn("underline", "Sublinhado (Ctrl+U)", "<u>U</u>")}
        ${btn("strike", "Tachado (Ctrl+Shift+S)", "<s>S</s>")}
        <label class="tb-btn color-pick" title="Cor do texto">A<input type="color" data-cmd="textColor" value="#1f2328" /></label>
        <label class="tb-btn color-pick" title="Marca-texto">${icons.marker}<input type="color" data-cmd="highlight" value="#fde047" /></label>
        ${btn("bullet", "Lista", icons.list)}
        ${btn("task", "Checklist", icons.check)}
        ${btn("align", "Alinhamento", icons.align)}
        ${btn("image", "Inserir imagem", icons.image)}
        ${btn("emoji", "Emojis (Ctrl+.)", "😀", "data-emoji-btn")}
        ${btn("clear", "Limpar formatação", icons.eraser)}
      </div>
      <div class="editor" spellcheck="true"></div>
      <div class="confirm" hidden>
        <span>Apagar esta nota de vez?</span>
        <button type="button" data-confirm="yes">Apagar</button>
        <button type="button" data-confirm="no">Cancelar</button>
      </div>
      <div class="resize-grip" title="Redimensionar"></div>
      <input type="file" accept="image/*" class="file-input" hidden />
    </div>`;

  const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T;
  const noteEl = $<HTMLDivElement>(".note");
  const editorEl = $<HTMLDivElement>(".editor");

  const applyLook = () => {
    noteEl.style.setProperty("--note-bg", note.color);
    noteEl.classList.toggle("dark", isDark(note.color));
    noteEl.style.setProperty("--note-font", current.fontFamily);
    noteEl.style.setProperty("--note-size", `${current.fontSize}px`);
    noteEl.classList.toggle("images-fit", current.imagesFollowNote);
    $(".toolbar").toggleAttribute("hidden", !current.showToolbar);
    $("[data-cmd=pin]").classList.toggle("active", note.alwaysOnTop);
  };
  applyLook();

  // ---------- Salvamento ----------
  const persist = debounce(() => api.saveNote(note).catch(console.error), 400);

  const editor = new Editor({
    element: editorEl,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
      TextStyleKit,
      Highlight.configure({ multicolor: true }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({ placeholder: "Escreva algo… cole imagens com Ctrl+V" }),
      FileImage,
    ],
    content: note.content ? hydrateImages(note.content, imagesDir) : "",
    autofocus: "end",
    editorProps: {
      handlePaste: (_view, event) => handleImagePaste(event),
      handleDrop: (_view, event) => insertImageFiles(Array.from((event as DragEvent).dataTransfer?.files ?? [])),
    },
    onUpdate: ({ editor }) => {
      adoptForeignImages();
      note.content = dehydrateImages(editor.getJSON() as JSONContent);
      persist();
    },
    onSelectionUpdate: () => syncToolbar(),
    onTransaction: () => syncToolbar(),
  });

  /** Salva as imagens como arquivo e insere com a largura configurada. */
  function insertImageFiles(files: File[]): boolean {
    const images = files.filter((f) => IMAGE_EXT[f.type]);
    if (!images.length) return false;
    (async () => {
      for (const file of images) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const name = await api.saveImage(bytes, IMAGE_EXT[file.type]);
        const available = editorEl.clientWidth - 24;
        const natural = await naturalWidth(file);
        const width = Math.max(40, Math.round(Math.min(natural, (available * current.imageWidthPercent) / 100)));
        editor
          .chain()
          .focus()
          .insertContent({ type: "image", attrs: { src: fileToSrc(imagesDir, name), file: name, width } })
          .run();
      }
    })().catch((e) => console.error("Falha ao colar imagem", e));
    return true;
  }

  /**
   * Cada sistema entrega a imagem colada de um jeito: como arquivo, como item
   * do tipo "file" ou (WebKitGTK) como HTML com <img src="blob:...">.
   */
  function handleImagePaste(event: ClipboardEvent): boolean {
    const data = event.clipboardData;
    if (!data) return false;
    const files = Array.from(data.files ?? []);
    for (const item of Array.from(data.items ?? [])) {
      const f = item.kind === "file" ? item.getAsFile() : null;
      if (f && !files.some((x) => x.size === f.size && x.type === f.type)) files.push(f);
    }
    if (insertImageFiles(files)) return true;

    const html = data.getData("text/html");
    const srcs = Array.from(html.matchAll(/<img[^>]+src="((?:blob:|data:image\/)[^"]+)"/gi), (m) => m[1]);
    if (!srcs.length) return false;
    (async () => {
      const blobs = await Promise.all(srcs.map((src) => fetch(src).then((r) => r.blob())));
      insertImageFiles(blobs.map((b, i) => new File([b], `colada-${i}`, { type: b.type || "image/png" })));
    })().catch((e) => console.error("Falha ao ler imagem colada", e));
    return true;
  }

  /**
   * No Linux (WebKitGTK) a imagem colada às vezes entra direto no editor como
   * <img src="blob:...">, sem passar pelo evento de colar. Aqui ela é salva
   * como arquivo e ganha a largura configurada, igual às outras.
   */
  const adopting = new Set<string>();
  function adoptForeignImages() {
    editor.state.doc.descendants((node) => {
      const src: string | null = node.attrs?.src ?? null;
      if (node.type.name !== "image" || node.attrs.file || !src) return;
      if (!/^(blob:|data:image\/)/.test(src) || adopting.has(src)) return;
      adopting.add(src);
      (async () => {
        const blob = await fetch(src).then((r) => r.blob());
        const ext = IMAGE_EXT[blob.type] ?? "png";
        const name = await api.saveImage(new Uint8Array(await blob.arrayBuffer()), ext);
        const natural = await naturalWidth(blob);
        const available = editorEl.clientWidth - 24;
        const width = Math.max(40, Math.round(Math.min(natural, (available * current.imageWidthPercent) / 100)));
        // A posição pode ter mudado enquanto salvava: procura de novo.
        editor.state.doc.descendants((n, pos) => {
          if (n.type.name === "image" && n.attrs.src === src) {
            editor.view.dispatch(
              editor.state.tr.setNodeMarkup(pos, undefined, { ...n.attrs, src: fileToSrc(imagesDir, name), file: name, width }),
            );
            return false;
          }
        });
      })()
        .catch((e) => console.error("Falha ao guardar imagem colada", e))
        .finally(() => adopting.delete(src));
    });
  }

  function naturalWidth(file: Blob): Promise<number> {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => (resolve(img.naturalWidth), URL.revokeObjectURL(url));
      img.onerror = () => (resolve(10_000), URL.revokeObjectURL(url));
      img.src = url;
    });
  }

  // ---------- Barra de formatação ----------
  const fontDd = $<HTMLElement>("[data-dd=font]");
  const sizeDd = $<HTMLElement>("[data-dd=size]");

  /** Mostra o valor atual no botão do menu e marca o item escolhido. */
  function setDdValue(dd: HTMLElement, value: string, label: string) {
    dd.querySelector(".dd-label")!.textContent = label;
    dd.querySelectorAll<HTMLElement>(".dd-item").forEach((it) => it.classList.toggle("active", it.dataset.value === value));
  }

  function syncToolbar() {
    const marks: Record<string, string> = { bold: "bold", italic: "italic", underline: "underline", strike: "strike" };
    for (const [cmd, mark] of Object.entries(marks)) {
      root.querySelector(`[data-cmd=${cmd}]`)?.classList.toggle("active", editor.isActive(mark));
    }
    root.querySelector("[data-cmd=bullet]")?.classList.toggle("active", editor.isActive("bulletList"));
    root.querySelector("[data-cmd=task]")?.classList.toggle("active", editor.isActive("taskList"));
    const style = editor.getAttributes("textStyle");
    const family = style.fontFamily ?? current.fontFamily;
    setDdValue(fontDd, family, FONTS.find((f) => f.value === family)?.name ?? "Fonte");
    const size = style.fontSize ? parseInt(style.fontSize, 10) : current.fontSize;
    setDdValue(sizeDd, String(size), String(size));
  }

  const alignCycle = ["left", "center", "right", "justify"] as const;
  const fileInput = $<HTMLInputElement>(".file-input");
  fileInput.addEventListener("change", () => {
    insertImageFiles(Array.from(fileInput.files ?? []));
    fileInput.value = "";
  });

  const confirmEl = $<HTMLDivElement>(".confirm");
  const actions: Record<string, () => void> = {
    new: () => void api.newNote(),
    list: () => void api.openNotesList(),
    toolbar: () => {
      current.showToolbar = !current.showToolbar;
      applyLook();
    },
    colors: () => $(".color-row").toggleAttribute("hidden"),
    pin: async () => {
      note.alwaysOnTop = !note.alwaysOnTop;
      await api.setAlwaysOnTop(note.id, note.alwaysOnTop);
      applyLook();
    },
    settings: () => void api.openSettings(),
    delete: () => (confirmEl.hidden = false),
    hide: async () => {
      // Grava o que está pendente antes de fechar: o Rust relê do disco.
      note.open = false;
      persist.cancel();
      try {
        await api.saveNote(note);
      } catch (e) {
        console.error(e);
      }
      await api.hideNote(note.id);
    },
    bold: () => editor.chain().focus().toggleBold().run(),
    italic: () => editor.chain().focus().toggleItalic().run(),
    underline: () => editor.chain().focus().toggleUnderline().run(),
    strike: () => editor.chain().focus().toggleStrike().run(),
    bullet: () => editor.chain().focus().toggleBulletList().run(),
    task: () => editor.chain().focus().toggleTaskList().run(),
    align: () => {
      const now = alignCycle.find((a) => editor.isActive({ textAlign: a })) ?? "left";
      const next = alignCycle[(alignCycle.indexOf(now) + 1) % alignCycle.length];
      editor.chain().focus().setTextAlign(next).run();
    },
    image: () => fileInput.click(),
    emoji: () => toggleEmoji((e) => editor.chain().focus().insertContent(e).run()),
    clear: () => editor.chain().focus().unsetAllMarks().clearNodes().run(),
  };

  root.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement;
    const swatch = target.closest<HTMLElement>("[data-color]");
    if (swatch) {
      note.color = swatch.dataset.color!;
      applyLook();
      persist();
      $<HTMLElement>(".color-row").hidden = true;
      return;
    }
    const confirm = target.closest<HTMLElement>("[data-confirm]")?.dataset.confirm;
    if (confirm === "yes") return void api.deleteNote(note.id);
    if (confirm === "no") return void (confirmEl.hidden = true);
    const cmd = target.closest<HTMLElement>("button[data-cmd]")?.dataset.cmd;
    if (cmd && actions[cmd]) actions[cmd]();
  });

  /*
   * No WebKitGTK (Linux), clicar numa caixa de seleção ou no seletor de cor
   * desfaz a seleção do texto antes do "change" chegar. Por isso a seleção é
   * guardada no instante do clique e devolvida antes de aplicar o estilo.
   */
  let savedSel: { from: number; to: number } | null = null;
  const toolbarEl = $<HTMLDivElement>(".toolbar");
  const rememberSelection = () => {
    const { from, to } = editor.state.selection;
    savedSel = { from, to };
  };
  toolbarEl.addEventListener("pointerdown", rememberSelection, true);
  toolbarEl.addEventListener("focusin", () => savedSel ?? rememberSelection());
  const styled = () => {
    const chain = editor.chain().focus();
    const max = editor.state.doc.content.size;
    if (savedSel && savedSel.to <= max) chain.setTextSelection(savedSel);
    return chain;
  };
  editor.on("focus", () => (savedSel = null));

  /** Muda o tamanho da seleção para o próximo da lista (passo +1 ou -1). */
  function stepFontSize(step: 1 | -1) {
    const style = editor.getAttributes("textStyle");
    const now = style.fontSize ? parseInt(style.fontSize, 10) : current.fontSize;
    const next =
      step > 0 ? FONT_SIZES.find((s) => s > now) ?? FONT_SIZES[FONT_SIZES.length - 1] : [...FONT_SIZES].reverse().find((s) => s < now) ?? FONT_SIZES[0];
    editor.chain().focus().setFontSize(`${next}px`).run();
  }

  /*
   * Fonte e tamanho usam menus próprios (e não <select>): o menu nativo do
   * WebKitGTK tira o foco do editor e a seleção do texto some antes de o
   * estilo ser aplicado. Aqui o mousedown é cancelado, então o editor nunca
   * perde a seleção.
   */
  const ddLists = Array.from(root.querySelectorAll<HTMLElement>(".dd-list"));
  const closeMenus = () => ddLists.forEach((l) => (l.hidden = true));
  for (const dd of [fontDd, sizeDd]) {
    dd.addEventListener("mousedown", (ev) => ev.preventDefault());
    dd.addEventListener("click", (ev) => {
      const target = ev.target as HTMLElement;
      const list = dd.querySelector<HTMLElement>(".dd-list")!;
      const item = target.closest<HTMLElement>(".dd-item");
      if (item) {
        const value = item.dataset.value!;
        const chain = editor.chain().focus();
        (dd === fontDd ? chain.setFontFamily(value) : chain.setFontSize(`${value}px`)).run();
        closeMenus();
        return;
      }
      const wasHidden = list.hidden;
      closeMenus();
      if (!wasHidden) return;
      // Posição fixa: a barra de formatação não corta o menu.
      const r = dd.getBoundingClientRect();
      const below = window.innerHeight - r.bottom - 8;
      const up = below < 120 && r.top > below;
      list.style.left = `${r.left}px`;
      list.style.maxHeight = `${Math.max(80, Math.min(240, up ? r.top - 8 : below))}px`;
      list.style.top = up ? "auto" : `${r.bottom + 2}px`;
      list.style.bottom = up ? `${window.innerHeight - r.top + 2}px` : "auto";
      list.hidden = false;
      list.querySelector(".dd-item.active")?.scrollIntoView({ block: "nearest" });
    });
  }
  document.addEventListener("mousedown", (ev) => {
    if (!(ev.target as HTMLElement).closest(".dd")) closeMenus();
  });
  $<HTMLInputElement>("[data-cmd=textColor]").addEventListener("input", (e) =>
    styled().setColor((e.target as HTMLInputElement).value).run(),
  );
  $<HTMLInputElement>("[data-cmd=highlight]").addEventListener("input", (e) =>
    styled().toggleHighlight({ color: (e.target as HTMLInputElement).value }).run(),
  );

  // Atalhos que não são do editor.
  document.addEventListener("keydown", (ev) => {
    const mod = ev.ctrlKey || ev.metaKey;
    if (mod && ev.key.toLowerCase() === "n") {
      ev.preventDefault();
      actions.new();
    } else if (mod && !ev.shiftKey && !ev.altKey && (ev.key === "[" || ev.key === "]")) {
      // Ctrl+[ diminui e Ctrl+] aumenta a fonte. Usa a tecla digitada (e não
      // a posição física) para funcionar igual no teclado ABNT2 e no americano.
      ev.preventDefault();
      stepFontSize(ev.key === "]" ? 1 : -1);
    } else if (mod && ev.key === ".") {
      ev.preventDefault();
      actions.emoji();
    } else if (ev.key === "Escape") {
      closeMenus();
      closeEmoji();
      confirmEl.hidden = true;
    }
  });

  // Redimensionar pela alça do canto (janela sem bordas do sistema).
  $(".resize-grip").addEventListener("mousedown", (ev) => {
    ev.preventDefault();
    void win.startResizeDragging("SouthEast");
  });

  // ---------- Posição e tamanho da janela ----------
  const saveGeometry = debounce(async () => {
    const scale = await win.scaleFactor();
    const pos = (await win.outerPosition()).toLogical(scale);
    const size = (await win.innerSize()).toLogical(scale);
    note.x = Math.round(pos.x);
    note.y = Math.round(pos.y);
    note.width = Math.round(size.width);
    note.height = Math.round(size.height);
    persist();
  }, 500);
  await win.onMoved(saveGeometry);
  await win.onResized(saveGeometry);

  // Reaplica posição salva (alguns ambientes ignoram a posição inicial).
  if (note.x != null && note.y != null) {
    win.setPosition(new LogicalPosition(note.x, note.y)).catch(() => {});
  }
  win.setSize(new LogicalSize(note.width, note.height)).catch(() => {});

  await listen<Settings>("settings-changed", (ev) => {
    current = ev.payload;
    applyTheme(current.theme);
    applyLook();
    syncToolbar();
  });

  // Não perde a digitação recente ao fechar, sair pela bandeja ou desligar.
  window.addEventListener("beforeunload", () => persist.flush());
  window.addEventListener("blur", () => persist.flush());
  syncToolbar();
}
