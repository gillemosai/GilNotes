# Como compilar o GilNotes

## Atalho: deixe o projeto dizer o que falta

```bash
npm install
npm run doctor
```

O `npm run doctor` confere Node, Rust e as bibliotecas do sistema, e mostra o comando exato para instalar o que faltar. Ele também roda sozinho antes de todo `npm run tauri ...`.

## Erro "cargo: not found" (ou "failed to run 'cargo metadata'")

Esse erro quer dizer que o **Rust não está instalado** ou que o terminal ainda não o encontra. O Tauri usa o Rust para compilar a parte nativa do app.

**Linux:**

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh   # instala o Rust (aceite a opção padrão)
source "$HOME/.cargo/env"                                        # carrega no terminal atual
cargo --version                                                  # deve mostrar a versão
```

**Windows:** baixe e rode o `rustup-init.exe` em https://rustup.rs e depois **feche e abra o terminal** (ou o VS Code).

Se você acabou de instalar e o erro continua, é só o terminal antigo: abra um novo ou rode `source "$HOME/.cargo/env"`.

## Pré-requisitos por sistema

Sempre: **Node.js 20 ou mais novo** (recomendado 22) e **Rust** (via [rustup](https://rustup.rs)).

### Ubuntu, Debian, Mint, Pop!_OS

```bash
sudo apt update
sudo apt install -y libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev pkg-config
```

### Fedora

```bash
sudo dnf install -y webkit2gtk4.1-devel openssl-devel curl wget file libappindicator-gtk3-devel librsvg2-devel libxdo-devel pkgconf-pkg-config
sudo dnf group install -y c-development
```

### Arch, Manjaro, EndeavourOS

```bash
sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl appmenu-gtk-module libappindicator-gtk3 librsvg xdotool
```

### openSUSE

```bash
sudo zypper in webkit2gtk3-devel libopenssl-devel curl wget file libappindicator3-1 librsvg-devel
sudo zypper in -t pattern devel_basis
```

### Windows 10 e 11

1. **Microsoft C++ Build Tools** (o Rust precisa dele):
   ```powershell
   winget install Microsoft.VisualStudio.2022.BuildTools --override "--add Microsoft.VisualStudio.Workload.VCTools --includeRecommended --passive"
   ```
2. **WebView2**: já vem no Windows 11. No Windows 10, se faltar:
   ```powershell
   winget install Microsoft.EdgeWebView2Runtime
   ```
3. **Rust**: https://rustup.rs (escolha o padrão `x86_64-pc-windows-msvc`).
4. **Node.js 22**: `winget install OpenJS.NodeJS.LTS`

Lista oficial e sempre atualizada: https://v2.tauri.app/start/prerequisites/

## Rodando

```bash
npm install
npm run tauri dev     # abre o app em modo de desenvolvimento
npm run check         # tipos + testes do núcleo em Rust
npm run tauri build   # gera os pacotes do seu sistema
```

A primeira compilação demora alguns minutos (o Rust baixa e compila as dependências). As seguintes são rápidas.
