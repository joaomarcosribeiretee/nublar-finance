# Design

## Identidade

Escura, minimalista e premium (decisão de 2026-12-10: manter a identidade atual, sem repaginar).

- Fundo verde quase preto, texto claro, **um** momento dourado (`--accent`) por tela.
- Fraunces nos valores e títulos de destaque; Outfit na interface e nos rótulos.
- Informação direto no fundo, separada por fios (`--line`), não por cartões.
- Verde = entrou, salmão = saiu, azul-acinzentado = transferência.

## Fonte da verdade

| O quê | Onde |
|---|---|
| Cores (escuro e claro) | `apps/desktop/src/styles/tokens.css` |
| Fontes, movimento, layout | `apps/desktop/src/index.css` |
| Telas e explorações | Paper, arquivo **Nublar** (tokens espelhados do tema escuro) |

O código manda. Se mudar uma cor no `tokens.css`, atualize o token de mesmo nome no Paper.

## Fluxo para tela nova ou mudança visual

1. Desenhar no Paper usando os tokens do arquivo (celular 390 px e desktop 1440 px).
2. Mostrar antes e depois lado a lado no Paper.
3. Só com o desenho aprovado, implementar no código.

Auditoria das passagens visuais anteriores: [AUDIT.md](AUDIT.md).
