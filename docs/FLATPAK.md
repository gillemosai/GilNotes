# Flatpak e Flathub

## Regras do Flathub que afetam este projeto

Desde outubro de 2026 o Flathub tem uma política de IA ([requisitos](https://docs.flathub.org/docs/for-app-authors/requirements)):

- **O manifesto do Flathub não pode ter conteúdo gerado ou assistido por IA.** Por isso este repositório **não** traz um manifesto Flatpak pronto: ele deve ser escrito à mão pelo mantenedor.
- Código ou documentação feitos com IA precisam ser declarados na submissão (veja a seção "Uso de IA" no README).
- O pedido de submissão, os commits no repositório do Flathub e as respostas aos revisores não podem ser escritos por IA.
- Apps com pouco tempo de vida costumam ser recusados. O plano é publicar pelo GitHub Releases primeiro e submeter depois de algumas versões.

## O que o manifesto vai precisar

Checklist para quem for escrever o manifesto (`io.github.gillemosai.GilNotes.yml`):

- Runtime `org.gnome.Platform` e SDK `org.gnome.Sdk` (trazem o WebKitGTK 4.1), mais as extensões do SDK para Rust e Node.
- Dependências do npm e do Cargo baixadas antes do build (o build do Flathub roda sem internet). A ferramenta oficial para isso é o [flatpak-builder-tools](https://github.com/flatpak/flatpak-builder-tools) (`flatpak-cargo-generator.py` e `flatpak-node-generator`).
- Build com `npm run tauri build -- --no-bundle` e instalação de:
  - `src-tauri/target/release/gilnotes` em `/app/bin/`
  - `packaging/linux/io.github.gillemosai.GilNotes.desktop` em `/app/share/applications/`
  - `packaging/linux/io.github.gillemosai.GilNotes.metainfo.xml` em `/app/share/metainfo/`
  - `packaging/icon/gilnotes.svg` como `/app/share/icons/hicolor/scalable/apps/io.github.gillemosai.GilNotes.svg`
  - `LICENSE` em `/app/share/licenses/io.github.gillemosai.GilNotes/`
- Permissões mínimas: `--socket=wayland`, `--socket=fallback-x11`, `--share=ipc`, `--device=dri`. O ícone da bandeja usa `--talk-name=org.kde.StatusNotifierWatcher`.
- Para o Modo compatibilidade funcionar dentro do Flatpak, o app precisa de acesso ao X11 também em sessão Wayland (`--socket=x11` em vez de `fallback-x11`). Avaliar com os revisores.

Tutorial oficial: https://docs.flathub.org/docs/for-app-authors/submission
