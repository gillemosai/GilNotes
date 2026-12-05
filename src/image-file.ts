// Imagem guardada como arquivo local: a nota salva só o nome do arquivo
// (atributo `file`) e o tamanho; o endereço real é montado ao abrir.
import Image from "@tiptap/extension-image";
import type { JSONContent } from "@tiptap/core";
import { convertFileSrc } from "@tauri-apps/api/core";

export const FileImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      file: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-file"),
        renderHTML: (attrs: { file?: string | null }) => (attrs.file ? { "data-file": attrs.file } : {}),
      },
    };
  },
}).configure({
  inline: false,
  allowBase64: false,
  resize: {
    enabled: true,
    directions: ["bottom-right", "bottom-left", "top-right", "top-left", "right", "left"],
    minWidth: 40,
    minHeight: 40,
    alwaysPreserveAspectRatio: true,
  },
});

function joinPath(dir: string, file: string) {
  const sep = dir.includes("\\") && !dir.includes("/") ? "\\" : "/";
  return dir.endsWith(sep) ? dir + file : dir + sep + file;
}

export function fileToSrc(imagesDir: string, file: string) {
  return convertFileSrc(joinPath(imagesDir, file));
}

/** Percorre o conteúdo e ajusta o `src` das imagens locais. */
function mapImages(node: JSONContent, fn: (attrs: Record<string, any>) => Record<string, any>): JSONContent {
  const out: JSONContent = { ...node };
  if (node.type === "image" && node.attrs?.file) out.attrs = fn({ ...node.attrs });
  if (node.content) out.content = node.content.map((c) => mapImages(c, fn));
  return out;
}

/** Ao abrir: monta o endereço de cada imagem a partir do nome do arquivo. */
export function hydrateImages(content: JSONContent, imagesDir: string): JSONContent {
  return mapImages(content, (a) => ({ ...a, src: fileToSrc(imagesDir, a.file) }));
}

/** Ao salvar: remove o endereço, que muda de computador para computador. */
export function dehydrateImages(content: JSONContent): JSONContent {
  return mapImages(content, (a) => ({ ...a, src: null }));
}
