// Janela de configurações.
import { api, applyTheme, FONT_SIZES, FONTS, NOTE_COLORS, type Settings } from "./api";

export async function mountSettings(root: HTMLElement) {
  const [s, info] = await Promise.all([api.getSettings(), api.sessionInfo()]);
  applyTheme(s.theme);
  const isLinux = info.os === "linux";
  const isGnomeWayland = isLinux && info.wayland && /gnome/i.test(info.desktop) && !info.compat;

  root.innerHTML = `
    <form class="settings">
      <h1>Configurações</h1>

      <fieldset>
        <legend>Aparência</legend>
        <label>Cor das notas novas
          <select name="defaultColor">${NOTE_COLORS.map((c) => `<option value="${c.value}">${c.name}</option>`).join("")}</select>
        </label>
        <label>Fonte padrão
          <select name="fontFamily">${FONTS.map((f) => `<option value="${f.value}">${f.name}</option>`).join("")}</select>
        </label>
        <label>Tamanho da fonte padrão
          <select name="fontSize">${FONT_SIZES.map((n) => `<option value="${n}">${n}</option>`).join("")}</select>
        </label>
        <label>Tema
          <select name="theme">
            <option value="system">Seguir o sistema</option>
            <option value="light">Claro</option>
            <option value="dark">Escuro</option>
          </select>
        </label>
        <label class="check"><input type="checkbox" name="showToolbar" /> Mostrar a barra de formatação</label>
      </fieldset>

      <fieldset>
        <legend>Imagens</legend>
        <label><span>Largura da imagem colada: <output name="imgOut"></output>% da nota</span>
          <input type="range" name="imageWidthPercent" min="20" max="100" step="5" />
        </label>
        <label class="check"><input type="checkbox" name="imagesFollowNote" /> Imagem nunca passa da largura da nota (encolhe junto)</label>
        <p class="hint">Depois de colar, arraste os cantos da imagem para aumentar ou diminuir.</p>
      </fieldset>

      <fieldset>
        <legend>Janelas</legend>
        <label class="check"><input type="checkbox" name="newNotesOnTop" /> Notas novas ficam sempre no topo</label>
        <label class="check"><input type="checkbox" name="hideFromTaskbar" /> Esconder notas da barra de tarefas</label>
        ${
          isLinux
            ? `<label class="check"><input type="checkbox" name="linuxCompatMode" /> Modo compatibilidade (XWayland)</label>
               <p class="hint">No GNOME com Wayland, o sistema não deixa apps ficarem no topo nem lembrarem a posição.
               O modo compatibilidade resolve isso rodando via XWayland, mas pode deixar o texto levemente borrado
               em escala fracionada. Vale depois de reiniciar o GilNotes.${
                 isGnomeWayland
                   ? " Sem ele, use o botão direito na nota e escolha “Sempre visível” (ou Super + clique)."
                   : ""
               }</p>`
            : ""
        }
      </fieldset>

      <p class="status" aria-live="polite"></p>
    </form>`;

  const form = root.querySelector("form")!;
  const status = root.querySelector(".status")!;
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null;

  for (const [key, value] of Object.entries(s)) {
    const el = field(key);
    if (!el) continue;
    if (el instanceof HTMLInputElement && el.type === "checkbox") el.checked = Boolean(value);
    else el.value = String(value);
  }
  const out = form.querySelector("output")!;
  out.textContent = String(s.imageWidthPercent);

  form.addEventListener("input", async () => {
    const next: Settings = { ...s };
    for (const key of Object.keys(s) as (keyof Settings)[]) {
      const el = field(key);
      if (!el) continue;
      const v = el instanceof HTMLInputElement && el.type === "checkbox" ? el.checked : el.value;
      (next as any)[key] = typeof s[key] === "number" ? Number(v) : v;
    }
    out.textContent = String(next.imageWidthPercent);
    applyTheme(next.theme);
    try {
      await api.saveSettings(next);
      Object.assign(s, next);
      status.textContent = "Salvo.";
    } catch (e) {
      status.textContent = `Não consegui salvar: ${e}`;
    }
  });
}
