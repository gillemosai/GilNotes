#!/usr/bin/env node
// Verifica se o computador tem tudo para compilar o GilNotes e, se faltar
// algo, mostra o comando exato para instalar.
//
//   npm run doctor            relatório completo
//   node scripts/doctor.mjs --quiet   só fala se faltar algo (usado antes do `npm run tauri`)

import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";

const quiet = process.argv.includes("--quiet");
const os = platform();
const problems = [];
const ok = [];

const c = process.stdout.isTTY
  ? { red: (s) => `\x1b[31m${s}\x1b[0m`, green: (s) => `\x1b[32m${s}\x1b[0m`, bold: (s) => `\x1b[1m${s}\x1b[0m`, dim: (s) => `\x1b[2m${s}\x1b[0m` }
  : { red: (s) => s, green: (s) => s, bold: (s) => s, dim: (s) => s };

function run(cmd) {
  try {
    return execSync(cmd, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return null;
  }
}

// ---------- Node ----------
const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor >= 20) ok.push(`Node ${process.versions.node}`);
else
  problems.push({
    title: `Node ${process.versions.node} é antigo (precisa da versão 20 ou mais nova, recomendado 22).`,
    fix: ["Instale pelo https://nodejs.org ou pelo nvm:", "  nvm install 22 && nvm use 22"],
  });

// ---------- Rust ----------
const cargo = run("cargo --version");
const cargoBin = join(homedir(), ".cargo", "bin", os === "win32" ? "cargo.exe" : "cargo");
if (cargo) {
  ok.push(cargo);
} else if (existsSync(cargoBin)) {
  problems.push({
    title: "O Rust está instalado, mas este terminal ainda não o encontra (erro \"cargo: not found\").",
    fix:
      os === "win32"
        ? ["Feche e abra o terminal (ou o VS Code) e rode de novo."]
        : ["Rode no terminal:", "  source \"$HOME/.cargo/env\"", "ou feche e abra o terminal de novo."],
  });
} else {
  problems.push({
    title: "O Rust não está instalado (é por isso que aparece \"cargo: not found\").",
    fix:
      os === "win32"
        ? [
            "1. Baixe e rode o instalador: https://rustup.rs (rustup-init.exe)",
            "2. Feche e abra o terminal e rode de novo: npm run doctor",
          ]
        : [
            "1. Instale com o rustup (instalador oficial):",
            "     curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh",
            "2. Carregue no terminal atual:",
            "     source \"$HOME/.cargo/env\"",
            "3. Confira: cargo --version",
          ],
  });
}

// ---------- Bibliotecas do sistema ----------
function linuxDistro() {
  try {
    const txt = readFileSync("/etc/os-release", "utf8");
    const get = (k) => (txt.match(new RegExp(`^${k}="?([^"\\n]*)"?`, "m")) || [])[1] || "";
    return `${get("ID")} ${get("ID_LIKE")}`.toLowerCase();
  } catch {
    return "";
  }
}

if (os === "linux") {
  const libs = [
    { pc: "webkit2gtk-4.1", name: "WebKitGTK 4.1" },
    { pc: "gtk+-3.0", name: "GTK 3" },
    { pc: "librsvg-2.0", name: "librsvg" },
  ];
  const appindicator = run("pkg-config --exists ayatana-appindicator3-0.1 && echo y") || run("pkg-config --exists appindicator3-0.1 && echo y");
  const hasPkgConfig = run("pkg-config --version");
  const missing = hasPkgConfig ? libs.filter((l) => !run(`pkg-config --exists ${l.pc} && echo y`)).map((l) => l.name) : ["pkg-config", ...libs.map((l) => l.name)];
  if (!appindicator) missing.push("AppIndicator (ícone da bandeja)");

  if (missing.length === 0) {
    ok.push("Bibliotecas do Linux (WebKitGTK, GTK, AppIndicator, librsvg)");
  } else {
    const d = linuxDistro();
    let cmd;
    if (/debian|ubuntu|mint|pop|elementary|zorin/.test(d))
      cmd = "sudo apt update && sudo apt install -y libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev pkg-config";
    else if (/fedora|rhel|centos|nobara/.test(d))
      cmd = "sudo dnf install -y webkit2gtk4.1-devel openssl-devel curl wget file libappindicator-gtk3-devel librsvg2-devel libxdo-devel pkgconf-pkg-config && sudo dnf group install -y c-development";
    else if (/arch|manjaro|endeavouros|cachyos/.test(d))
      cmd = "sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl appmenu-gtk-module libappindicator-gtk3 librsvg xdotool";
    else if (/opensuse|suse/.test(d))
      cmd = "sudo zypper in webkit2gtk3-devel libopenssl-devel curl wget file libappindicator3-1 librsvg-devel && sudo zypper in -t pattern devel_basis";
    problems.push({
      title: `Faltam bibliotecas do sistema: ${missing.join(", ")}.`,
      fix: cmd
        ? ["Instale com:", `  ${cmd}`]
        : ["Veja a lista para a sua distribuição em: https://v2.tauri.app/start/prerequisites/#linux"],
    });
  }
}

if (os === "win32") {
  const vswhere = join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "Microsoft Visual Studio", "Installer", "vswhere.exe");
  const msvc = existsSync(vswhere) && run(`"${vswhere}" -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`);
  if (msvc) ok.push("Microsoft C++ Build Tools");
  else
    problems.push({
      warn: true,
      title: "Não achei as ferramentas de C++ da Microsoft (o Rust precisa delas no Windows).",
      fix: [
        "Instale o Visual Studio Build Tools com a carga \"Desenvolvimento para desktop com C++\":",
        "  winget install Microsoft.VisualStudio.2022.BuildTools --override \"--add Microsoft.VisualStudio.Workload.VCTools --includeRecommended --passive\"",
      ],
    });
  const wv = run('reg query "HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\EdgeUpdate\\Clients\\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" /v pv') ||
    run('reg query "HKCU\\Software\\Microsoft\\EdgeUpdate\\Clients\\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" /v pv');
  if (wv) ok.push("WebView2");
  else
    problems.push({
      warn: true,
      title: "WebView2 não encontrado (já vem no Windows 11; no Windows 10 pode faltar).",
      fix: ["Instale: winget install Microsoft.EdgeWebView2Runtime"],
    });
}

if (os === "darwin" && !run("xcode-select -p")) {
  problems.push({ title: "Faltam as ferramentas de linha de comando do Xcode.", fix: ["Rode: xcode-select --install"] });
}

// ---------- Dependências do npm ----------
if (!existsSync("node_modules/@tauri-apps/cli")) {
  problems.push({ title: "As dependências do projeto ainda não foram baixadas.", fix: ["Rode: npm install"] });
} else ok.push("Dependências do npm");

// ---------- Relatório ----------
// Avisos (detecção menos confiável) não bloqueiam o build.
const blocking = problems.filter((p) => !p.warn);
if (problems.length === 0 || (quiet && blocking.length === 0)) {
  if (!quiet) {
    console.log(c.bold("GilNotes: tudo pronto para compilar.\n"));
    ok.forEach((o) => console.log(`  ${c.green("✔")} ${o}`));
    console.log(`\nPróximo passo: ${c.bold("npm run tauri dev")}`);
  }
  process.exit(0);
}

console.log(c.bold(`\nGilNotes: falta${problems.length > 1 ? "m" : ""} ${problems.length} coisa${problems.length > 1 ? "s" : ""} para compilar.\n`));
ok.forEach((o) => console.log(`  ${c.green("✔")} ${o}`));
problems.forEach((p, i) => {
  console.log(`\n  ${p.warn ? "⚠" : c.red("✘")} ${c.bold(p.title)}`);
  p.fix.forEach((l) => console.log(`     ${l}`));
});
console.log(c.dim("\nDepois de instalar, rode de novo: npm run doctor"));
console.log(c.dim("Guia completo: docs/DESENVOLVIMENTO.md\n"));
process.exit(blocking.length ? 1 : 0);
