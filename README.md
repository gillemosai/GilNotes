# GilNotes

Notas adesivas na tela para **Linux (GNOME e KDE)** e **Windows**, com o que falta nos apps de nota atuais:

- **Imagem colada que se ajusta à nota.** Cole uma imagem de qualquer tamanho e ela entra com a largura da nota. Depois é só arrastar os cantos para aumentar ou diminuir, mantendo a proporção.
- **Formatação de verdade:** fonte, tamanho, cor do texto, marca-texto, negrito, itálico, sublinhado, tachado, listas, checklist e alinhamento.
- **Seletor de emojis embutido**, com busca em português, recentes e tons de pele (`Ctrl + .`).
- **Configurável:** cor das notas, fonte e tamanho padrão, largura das imagens coladas, tema claro ou escuro, sempre no topo e mais.
- **Seus dados ficam no seu computador.** Cada nota é um arquivo JSON e as imagens ficam em arquivos separados.

> Status: **versão de prévia (0.1)**. Funciona, mas ainda está mudando bastante.

## Atalhos

| Atalho | Ação |
|---|---|
| `Ctrl + N` | Nova nota |
| `Ctrl + .` | Emojis |
| `Ctrl + B` / `I` / `U` | Negrito / itálico / sublinhado |
| `Ctrl + Shift + S` | Tachado |
| `Ctrl + V` | Colar texto ou imagem |

## GNOME, KDE e Wayland

No **GNOME com Wayland**, o próprio sistema não deixa nenhum app ficar sempre no topo nem lembrar onde a janela estava. Isso é uma decisão do GNOME, não um bug do GilNotes. Você tem duas saídas:

1. Clicar com o botão direito na nota (ou `Super` + clique) e escolher **Sempre visível**.
2. Ligar o **Modo compatibilidade** nas configurações. O GilNotes passa a rodar via XWayland, lembra a posição de cada nota e fica no topo sozinho. Em telas com escala fracionada, o texto pode ficar um pouco menos nítido.

No **KDE Plasma** e no **Windows**, o botão de fixar no topo funciona direto.

Mais detalhes em [docs/WAYLAND.md](docs/WAYLAND.md).

## Desenvolvimento

Requisitos: [Rust](https://rustup.rs), Node.js 22 e as [dependências do Tauri](https://v2.tauri.app/start/prerequisites/) para o seu sistema.

```bash
npm install
npm run tauri dev     # abre o app em modo de desenvolvimento
npm run check         # tipos + testes do núcleo em Rust
npm run tauri build   # gera os pacotes do seu sistema
```

Estrutura:

```
src/                 interface (TypeScript + editor TipTap)
src-tauri/           núcleo em Rust (janelas, bandeja, arquivos)
packaging/linux/     .desktop e metainfo (Flatpak/Flathub)
packaging/windows/   manifesto e script do pacote MSIX
docs/                Wayland, Windows/Store, Flatpak e roadmap
```

## Pacotes

- **Windows:** `.msi`, `.exe` e `.msix` (Microsoft Store). Veja [docs/WINDOWS.md](docs/WINDOWS.md).
- **Linux:** `.deb`, `.rpm` e AppImage hoje; Flatpak a caminho. Veja [docs/FLATPAK.md](docs/FLATPAK.md).

Os pacotes saem pelo GitHub Actions ao criar uma tag `v*`.

## Uso de IA neste projeto

Parte do código e da documentação deste repositório foi escrita com ajuda de IA (Claude) e revisada pelo autor. Isso fica declarado aqui por transparência e porque o Flathub exige essa informação.

## Licença

[GPL-3.0-or-later](LICENSE) © 2026 Gil Lemos
