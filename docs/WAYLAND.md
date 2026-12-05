# GilNotes no Wayland (GNOME e KDE)

## O que o Wayland não deixa um app fazer

No X11 qualquer app podia escolher onde a janela aparece e pedir para ficar sempre no topo. No Wayland isso fica com o compositor (GNOME Shell, KWin), por segurança.

| Ambiente | Ficar no topo pelo app | Lembrar posição | Observação |
|---|---|---|---|
| Windows | Sim | Sim | Funciona direto |
| KDE Plasma (Wayland) | Parcial | Não | Use o menu da janela ou regras do KWin; suporte a layer-shell planejado |
| GNOME (Wayland) | Não | Não | Bloqueado por design no GNOME |
| Qualquer um com Modo compatibilidade | Sim | Sim | Roda via XWayland |
| Sessão X11 | Sim | Sim | Funciona direto |

## Modo compatibilidade

Liga em **Configurações > Janelas > Modo compatibilidade** e vale depois de reiniciar o app. Também dá para forçar pela linha de comando:

```bash
GILNOTES_COMPAT=1 gilnotes
```

Por baixo, o app define `GDK_BACKEND=x11` antes de abrir as janelas.

## Planos

- **KDE:** usar o protocolo layer-shell para colar a nota na área de trabalho.
- **GNOME:** uma extensão opcional, publicada à parte no extensions.gnome.org, que só cuida de posição e camada das notas e conversa com o app por D-Bus. Se uma versão nova do GNOME quebrar a extensão, o app continua funcionando.
