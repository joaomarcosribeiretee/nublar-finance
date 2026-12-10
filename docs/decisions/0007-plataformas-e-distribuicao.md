# 0007 — Plataformas e distribuição

Data: 2026-12-10 · Status: aceita (dono do produto) · Substitui "mobile em React Native" do `tecnico.md`

## Objetivo

O Nublar existe em quatro formas: **web**, **instalador desktop** (Windows, Mac, Linux), **Android** e **Apple** (iPhone). Tudo sai de **um código só**: o React + Vite de `apps/desktop`.

## Como cada forma é feita

| Forma | Embrulho | Fase |
|---|---|---|
| Web | Build Vite no Cloudflare Workers (`wrangler.jsonc`) | Agora |
| Celular sem loja | **PWA**: o mesmo site, instalável ("Adicionar à Tela de Início" no iPhone, "Instalar app" no Android) | Agora |
| Desktop | Electron (`apps/desktop/electron`), instalador sem assinatura | Agora |
| Play Store | Capacitor sobre o mesmo build | Depois (US$ 25, uma vez) |
| App Store | Capacitor sobre o mesmo build | Depois (US$ 99/ano) |

Custo agora: zero. As lojas entram quando o dono do produto decidir pagar.

## Por que Capacitor e não React Native

React Native seria uma segunda interface para escrever e manter. O Capacitor embrulha o app que já existe, então uma tela nova chega a todas as plataformas de uma vez. Para um projeto de uma pessoa, desenvolvido com agentes, uma base só vale mais do que a interface 100% nativa.

## Consequências

- **A interface precisa funcionar de 375 px até o desktop.** Tela nova nasce responsiva (SPEC RNF6).
- **Nada de API exclusiva do Electron no código das telas.** O que for nativo (arquivo, notificação) passa por um adaptador em `src/lib`, com versão web.
- **Sem Mac disponível.** Builds de iOS e o instalador de Mac, quando entrarem, saem de um runner macOS no GitHub Actions.
- **API no Render gratuito.** Ela hiberna sem uso e a primeira chamada pode levar cerca de 1 minuto; isso foi aceito por agora. O app deve mostrar que o servidor está acordando em vez de parecer travado.
- **Store da Apple (diretriz 4.2).** App que é só um site embrulhado pode ser recusado. Antes de enviar, o app precisa parecer app: navegação nativa, sem barra de navegador, funcionando offline ao menos na abertura.
