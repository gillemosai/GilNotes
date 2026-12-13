<p align="center">
  <img src="packaging/icon/gilnotes.svg" width="96" alt="Ícone do GilNotes" />
</p>

<h1 align="center">GilNotes</h1>

<p align="center">
  Notas adesivas na tela para <b>Linux (GNOME e KDE)</b> e <b>Windows</b>,<br />
  com formatação rica, imagens que se ajustam à nota e emojis.
</p>

<p align="center">
  <a href="https://github.com/gillemosai/GilNotes/actions/workflows/ci.yml"><img src="https://github.com/gillemosai/GilNotes/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-GPL--3.0-blue" alt="Licença GPL-3.0" /></a>
  <img src="https://img.shields.io/badge/Linux-GNOME%20%7C%20KDE-informational" alt="Linux GNOME e KDE" />
  <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-informational" alt="Windows 10 e 11" />
  <img src="https://img.shields.io/badge/feito%20com-Tauri%202-24c8db" alt="Feito com Tauri 2" />
</p>

<p align="center">
  <img src="docs/screenshots/hero.png" alt="Três notas do GilNotes: uma com checklist e formatação, uma com imagem colada e outra com o seletor de emojis aberto" />
</p>

## Por que mais um app de notas?

Os apps de nota adesiva que existem hoje fazem pouco: no Windows, a imagem colada entra gigante; no GNOME, os widgets são extensões que quebram a cada versão nova; e quase nenhum deixa mudar fonte, cor ou tamanho do texto. O GilNotes resolve isso:

- **Imagem colada que se ajusta à nota.** Cole uma imagem de qualquer tamanho e ela entra com a largura da nota. Depois é só arrastar os cantos para aumentar ou diminuir, mantendo a proporção.
- **Formatação de verdade:** fonte, tamanho, cor do texto, marca-texto, negrito, itálico, sublinhado, tachado, listas, checklist e alinhamento.
- **Todas as notas num lugar só.** A janela "Notas" mostra o começo de cada nota, com busca. Clique para abrir: a nota usada por último sobe para o topo, então a lista se organiza pelo seu uso. Fechar uma nota no X só tira ela da tela; ela só some se você apagar.
- **Seletor de emojis embutido**, com busca em português, recentes e tons de pele (`Ctrl + .`).
- **Configurável:** cor das notas, fonte e tamanho padrão, largura das imagens coladas, tema claro ou escuro, sempre no topo e mais.
- **Seus dados ficam no seu computador.** Cada nota é um arquivo JSON e as imagens ficam em arquivos separados.

> Status: **versão de prévia (0.1)**. Funciona, mas ainda está mudando bastante.

## Veja funcionando

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/imagem-redimensionavel.gif" width="300" alt="Imagem de 1600 pixels colada na nota, entrando com a largura da nota e sendo redimensionada pelo canto" /><br />
      <sub>Uma imagem de 1600 px entra com a largura da nota e você ajusta pelos cantos.</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/configuracoes.png" width="320" alt="Janela de configurações do GilNotes" /><br />
      <sub>Cor, fonte, tamanho, largura das imagens, tema e comportamento das janelas.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/screenshots/lista-de-notas.png" width="320" alt="Janela Notas do GilNotes com a lista de notas, busca e a nota usada por último no topo" /><br />
      <sub>A janela "Notas": o começo de cada nota, busca e a usada por último sempre no topo. Abre pelo ícone da bandeja ou pelo botão de lista em qualquer nota.</sub>
    </td>
  </tr>
</table>

## Instalar

Baixe o arquivo do seu sistema na página de **[Releases](https://github.com/gillemosai/GilNotes/releases/latest)**.

### Ubuntu, Zorin OS, Linux Mint, Pop!_OS, Debian

Baixe o `GilNotes_..._amd64.deb` e, na pasta onde ele está:

```bash
sudo apt install ./GilNotes_*_amd64.deb
```

Ou dê dois cliques no arquivo e instale pela loja de aplicativos do sistema.

### Fedora, openSUSE

Baixe o `GilNotes-...x86_64.rpm` e:

```bash
sudo dnf install ./GilNotes-*.x86_64.rpm      # Fedora
sudo zypper install ./GilNotes-*.x86_64.rpm   # openSUSE
```

### Arch, Manjaro e qualquer outro Linux (AppImage)

O AppImage roda sem instalar:

```bash
chmod +x GilNotes_*_amd64.AppImage
./GilNotes_*_amd64.AppImage
```

No Arch, se der erro de FUSE: `sudo pacman -S fuse2`.

### Flatpak (qualquer Linux)

Enquanto o GilNotes não está no Flathub, baixe o `GilNotes.flatpak` e:

```bash
flatpak install --user ./GilNotes.flatpak
flatpak run io.github.gillemosai.GilNotes
```

Se o Flatpak pedir o runtime do GNOME, adicione o Flathub antes: `flatpak remote-add --if-not-exists --user flathub https://dl.flathub.org/repo/flathub.flatpakrepo`.

### Windows 10 e 11

Baixe o `GilNotes_..._x64-setup.exe` (ou o `.msi`) e dê dois cliques. Os instaladores ainda não são assinados, então o Windows pode mostrar o aviso do SmartScreen: clique em **Mais informações > Executar assim mesmo**. A versão da Microsoft Store está a caminho.

### Rodar direto do código

Veja [Desenvolvimento](#desenvolvimento).

## Atalhos

| Atalho | Ação |
|---|---|
| `Ctrl + N` | Nova nota |
| `Ctrl + .` | Emojis |
| `Ctrl + B` / `I` / `U` | Negrito / itálico / sublinhado |
| `Ctrl + Shift + S` | Tachado |
| `Ctrl + ]` / `Ctrl + [` | Aumentar / diminuir a fonte do texto selecionado |
| `Ctrl + V` | Colar texto ou imagem |

## GNOME, KDE e Wayland

No **GNOME com Wayland**, o próprio sistema não deixa nenhum app ficar sempre no topo nem lembrar onde a janela estava. Isso é uma decisão do GNOME, não um bug do GilNotes. Você tem duas saídas:

1. Clicar com o botão direito na nota (ou `Super` + clique) e escolher **Sempre visível**.
2. Ligar o **Modo compatibilidade** nas configurações. O GilNotes passa a rodar via XWayland, lembra a posição de cada nota e fica no topo sozinho. Em telas com escala fracionada, o texto pode ficar um pouco menos nítido.

No **KDE Plasma** e no **Windows**, o botão de fixar no topo funciona direto.

Mais detalhes em [docs/WAYLAND.md](docs/WAYLAND.md).

## Desenvolvimento

```bash
npm install
npm run doctor        # confere se falta algo no seu computador e mostra como instalar
npm run tauri dev     # abre o app em modo de desenvolvimento
npm run check         # tipos + testes do núcleo em Rust
npm run tauri build   # gera os pacotes do seu sistema
```

Você precisa de Node.js 22, [Rust](https://rustup.rs) e algumas bibliotecas do sistema. O `npm run doctor` diz exatamente o que falta e o comando para instalar.

> **Apareceu `cargo: not found`?** É o Rust que falta. No Linux:
> ```bash
> curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
> source "$HOME/.cargo/env"
> ```
> No Windows, instale pelo https://rustup.rs e abra um terminal novo. Guia completo por sistema (Ubuntu, Fedora, Arch, openSUSE, Windows) em [docs/DESENVOLVIMENTO.md](docs/DESENVOLVIMENTO.md).

Estrutura:

```
src/                 interface (TypeScript + editor TipTap)
src-tauri/           núcleo em Rust (janelas, bandeja, arquivos)
packaging/linux/     .desktop e metainfo (Flatpak/Flathub)
packaging/windows/   manifesto e script do pacote MSIX
docs/                desenvolvimento, Wayland, Windows/Store, Flatpak e roadmap
scripts/doctor.mjs   checagem de pré-requisitos (npm run doctor)
```

## Pacotes

- **Windows:** `.msi`, `.exe` e `.msix` (Microsoft Store). Veja [docs/WINDOWS.md](docs/WINDOWS.md).
- **Linux:** `.deb`, `.rpm`, AppImage e `.flatpak` (build local; Flathub a caminho). Veja [docs/FLATPAK.md](docs/FLATPAK.md).

Os pacotes saem pelo GitHub Actions e são publicados em Releases ao criar uma tag `v*`.

## Uso de IA neste projeto

Parte do código e da documentação deste repositório foi escrita com ajuda de IA (Claude) e revisada pelo autor. Isso fica declarado aqui por transparência e porque o Flathub exige essa informação.

## Licença

[GPL-3.0-or-later](LICENSE) © 2026 Gil Lemos
