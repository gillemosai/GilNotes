# Windows e Microsoft Store

## Gerar os pacotes

O jeito mais simples é deixar o GitHub Actions gerar tudo: crie uma tag (`git tag v0.1.0 && git push --tags`) ou rode o workflow **Release** na aba Actions. Os arquivos ficam no artefato `gilnotes-windows`:

- `.msi` e `-setup.exe`: instaladores comuns
- `.msix`: pacote para a Microsoft Store (sem assinatura)

Para gerar em uma máquina Windows:

```powershell
npm ci
npm run tauri build
./packaging/windows/build-msix.ps1 -Version 0.1.0.0
```

## Testar o MSIX no seu PC

O Windows só instala MSIX assinado. Para testar antes da Store, a Microsoft tem o winapp CLI, que cria um certificado de teste e assina o pacote:

```powershell
winget install microsoft.winappcli --source winget
winapp cert generate --if-exists skip
winapp cert install .\devcert.pfx   # como administrador, uma vez
```

Guia oficial: https://learn.microsoft.com/windows/apps/dev-tools/winapp-cli/guides/tauri

O `Publisher` do certificado precisa ser igual ao passado em `-Publisher` no script.

## Publicar na Microsoft Store

1. Crie a conta de desenvolvedor individual no Partner Center (gratuita desde setembro de 2025).
2. Reserve o nome **GilNotes**.
3. Em *Identidade do produto*, copie `Package/Identity/Name` e `Package/Identity/Publisher`.
4. Gere o MSIX com esses valores:
   ```powershell
   ./packaging/windows/build-msix.ps1 -Version 0.1.0.0 -IdentityName "<Name>" -Publisher "<Publisher>" -PublisherDisplayName "Gil Lemos"
   ```
5. Envie o `.msix` na submissão. A Store assina o pacote.

O MSIX usa o WebView2 que já vem no Windows 11 (e na maioria dos Windows 10 atualizados).
