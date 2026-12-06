# Flatpak e Flathub

Existem dois caminhos, e eles têm regras diferentes:

| | Flatpak local (já existe) | Flathub (loja oficial) |
|---|---|---|
| Para quê | Instalar e testar em qualquer Linux | Aparecer na loja do GNOME Software, KDE Discover e flathub.org |
| Manifesto | `packaging/flatpak/io.github.gillemosai.GilNotes.local.yml` | Escrito à mão pelo mantenedor, num repositório do Flathub |
| Pode ter IA? | Sim (foi feito com ajuda de IA) | **Não** |
| Como compila | Empacota o `.deb` gerado pelo Tauri | Tudo a partir do código-fonte, sem internet |

## 1. Flatpak local

O GitHub Actions gera o `GilNotes.flatpak` em cada versão (página de Releases). Para gerar no seu PC:

```bash
# uma vez
sudo apt install flatpak-builder    # Fedora: sudo dnf install flatpak-builder
flatpak remote-add --if-not-exists --user flathub https://dl.flathub.org/repo/flathub.flatpakrepo

# a cada build
npm run tauri build -- --bundles deb
cp src-tauri/target/release/bundle/deb/GilNotes_*_amd64.deb packaging/flatpak/gilnotes.deb
flatpak-builder --user --install --force-clean --install-deps-from=flathub \
  build-flatpak packaging/flatpak/io.github.gillemosai.GilNotes.local.yml
flatpak run io.github.gillemosai.GilNotes
```

O manifesto também compila a `libayatana-appindicator` (ícone da bandeja). O runtime do GNOME não traz essa biblioteca e, sem ela, o GilNotes fecha logo ao abrir com o erro `Failed to load ayatana-appindicator3 or appindicator3 dynamic library`. Foi o que aconteceu com o Flatpak da v0.1.0. O manifesto do Flathub precisa resolver isso também (o Flathub tem uma receita pronta em `flathub/shared-modules`).

## 2. Regras do Flathub que afetam o GilNotes

Conferidas na página oficial de [requisitos](https://docs.flathub.org/docs/for-app-authors/requirements) em dezembro de 2026 (a página não informa a data de cada regra):

**Sobre IA**
- O manifesto do Flathub não pode ter conteúdo gerado ou assistido por IA. Declarar não libera isso.
- Código, documentação ou empacotamento feitos com IA precisam ser declarados na submissão, dizendo quais partes e mais ou menos quanto. O revisor decide se aceita e pode recusar sem revisar.
- IA não pode abrir nem automatizar o pedido de submissão, nem escrever commits, descrição ou respostas aos revisores. Também não se pode pedir revisão feita por IA.
- Usar IA só para pesquisar, conversar ou depurar não precisa ser declarado, desde que nada gerado entre no app ou no empacotamento.

**Sobre o app**
- Tudo precisa ser compilado a partir do código-fonte, e o build roda **sem internet**. Por isso o manifesto local (que usa o `.deb`) não serve para o Flathub, e as dependências do npm e do Cargo precisam ser listadas no manifesto.
- Arquivos binários ou pré-compilados não podem estar no pedido de submissão.
- Permissões fixas no mínimo possível; quando existe um portal (XDG Portal) para a tarefa, ele é obrigatório.
- Apps com pouquíssimo tempo de existência geralmente não são aceitos.
- A interface, o `.desktop` e o metainfo precisam ter **tradução completa em inglês**. Hoje o GilNotes só tem português: isso precisa ser feito antes de submeter.
- O ID `io.github.gillemosai.GilNotes` está no formato exigido para projetos no GitHub (prefixo `io.github.` e pelo menos 4 partes).
- A licença precisa ser instalada em `/app/share/licenses/io.github.gillemosai.GilNotes/`.

## 3. Roteiro para você escrever o manifesto do Flathub

Pela regra acima, eu não escrevo este arquivo. Este é o caminho para você escrever, na ordem:

1. **Estude dois exemplos reais.** O [guia de Flatpak do Tauri](https://v2.tauri.app/distribute/flatpak/) mostra um manifesto que compila do código. Procure no GitHub da organização `flathub` outros apps feitos em Tauri para ver como resolveram.
2. **Crie o arquivo** `io.github.gillemosai.GilNotes.yml` com estas partes, nesta ordem:
   - `id`, `runtime` (`org.gnome.Platform`), `runtime-version` (a versão atual do GNOME no Flathub), `sdk` (`org.gnome.Sdk`) e `command` (`gilnotes`).
   - `sdk-extensions`: as extensões de Node e de Rust do Freedesktop SDK, e `build-options` com o `append-path` para elas.
   - `finish-args`: as permissões. Comece pelas mínimas (`--socket=wayland`, `--socket=fallback-x11`, `--share=ipc`, `--device=dri`) e só acrescente o que fizer falta, sabendo explicar o motivo de cada uma ao revisor.
   - `modules`: um módulo do GilNotes com fonte `git` apontando para a tag da versão (com o `commit` fixado), mais os arquivos `cargo-sources.json` e `node-sources.json`.
3. **Gere as fontes offline** com o [flatpak-builder-tools](https://github.com/flatpak/flatpak-builder-tools): `flatpak-cargo-generator.py` a partir do `src-tauri/Cargo.lock` e `flatpak-node-generator` a partir do `package-lock.json`. Esses arquivos são gerados por ferramenta, não por IA.
4. **Escreva os comandos de build**: instalar as dependências do npm em modo offline, compilar com `npm run tauri build -- --no-bundle` e instalar o binário, o `.desktop`, o metainfo, o ícone SVG e a licença nos caminhos da tabela de cima (os mesmos do manifesto local).
5. **Teste no seu PC** com `flatpak-builder --user --install --force-clean --install-deps-from=flathub build-dir io.github.gillemosai.GilNotes.yml` e rode o app.
6. **Passe o verificador do Flathub**: `flatpak run --command=flatpak-builder-lint org.flatpak.Builder manifest io.github.gillemosai.GilNotes.yml` (e o mesmo com `repo repo` depois do build).
7. **Submeta**: faça um fork de `flathub/flathub`, crie um branch a partir de `new-pr`, adicione o manifesto e os dois JSON, e abra o pull request contra `new-pr`. Escreva você mesmo a descrição e as respostas aos revisores. Tutorial oficial: https://docs.flathub.org/docs/for-app-authors/submission

**O que declarar sobre IA na submissão** (com as suas palavras): que partes do código do app, da documentação, do metainfo e do `.desktop` foram escritas com ajuda do Claude e revisadas por você, que o manifesto do Flathub foi escrito por você sem IA, e uma estimativa de quanto do código veio de IA.

Quando você terminar o manifesto, posso revisar e apontar problemas, sem reescrever o arquivo.

## Antes de submeter (checklist)

- [ ] Algumas versões publicadas no GitHub Releases e algum tempo de uso
- [ ] Interface traduzida para inglês
- [ ] Manifesto escrito à mão, testado localmente e aprovado no `flatpak-builder-lint`
- [ ] Prints atualizados no metainfo
