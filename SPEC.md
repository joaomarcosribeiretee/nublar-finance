# SPEC — Nublar MVP

O que o produto é: [README](README.md). Stack, regras e arquitetura: [docs/tecnico.md](docs/tecnico.md). Regras financeiras decididas: [docs/decisions/](docs/decisions/).

Este arquivo responde três perguntas: **onde o MVP precisa rodar**, **o que ele precisa fazer** e **como saber que chegou**.

---

## Linha de chegada

> O dono do produto usa o Nublar **todo dia, por 30 dias seguidos, no lugar da planilha**, pela web e pelo desktop, com os números batendo com o banco.

Não conta como chegada: rodar em `localhost`, passar no CI, ter a tela pronta sem dado real.

### Onde roda

| Peça | Alvo | Quando publica |
|---|---|---|
| Web (`apps/desktop` build Vite) | Cloudflare (`wrangler.jsonc`) | Todo push na `main`. Cada PR ganha uma URL de preview. |
| Celular (PWA) | O mesmo site, instalável no iPhone e no Android | Junto com a web. |
| Desktop (Electron) | Instalador no GitHub Releases (Windows; Mac via runner macOS) | Toda tag `vX.Y.Z`. |
| Play Store / App Store | Capacitor | Depois do MVP. Ver [0007](docs/decisions/0007-plataformas-e-distribuicao.md). |
| API (`apps/api`, NestJS) | Render, plano gratuito (`nublar-finance.onrender.com`) | Todo push na `main`. Hiberna sem uso: primeira chamada pode levar ~1 min. |
| Banco + Auth | Supabase | Migrações via `db:migrate` no deploy da API. |

Web e desktop falam com a mesma API pública via `VITE_API_URL`.

---

## Requisitos funcionais (MVP)

O mínimo para trocar a planilha. Cada item precisa funcionar contra a API publicada, com dados reais.

| # | Requisito | Regras |
|---|---|---|
| RF1 | Entrar e sair com Supabase Auth; cada usuário vê só os próprios dados | tecnico.md › Segurança |
| RF2 | Cadastrar contas (corrente, poupança, dinheiro, corretora, cripto) com saldo inicial | 0001 |
| RF3 | Lançar receita, despesa, transferência e investimento em poucos segundos (`N`) | tecnico.md › Modelo |
| RF4 | Cartões com limite, fechamento, vencimento e fatura que bate com o banco | 0001, 0004, 0006 |
| RF5 | Parcelamentos e recorrências gerando os lançamentos futuros | 0001, 0003 |
| RF6 | Tela Início: patrimônio, saldo, receitas e despesas do mês, faturas abertas, próximos compromissos | 0002 |
| RF7 | Investimentos por posição; cripto com cotação automática | 0002, 0005 |
| RF8 | Importar extrato CSV/OFX com detecção de duplicados | 0003 |

Fora do MVP: Open Finance, app mobile nativo, notificações, insights.

---

## Requisitos não funcionais

| # | Requisito | Como medir |
|---|---|---|
| RNF1 | Dinheiro em centavos inteiros (`bigint`), nunca float | Revisão + testes de ledger |
| RNF2 | Regra financeira só no backend | Revisão; frontend só formata |
| RNF3 | Toda consulta privada filtra pelo usuário autenticado | Teste E2E com dois usuários |
| RNF4 | Nenhum secret no Git; ambiente só por variável | CI + revisão |
| RNF5 | Tela Início carrega em < 2 s com a API acordada | Medição no E2E |
| RNF6 | Responsivo até 375 px (uso no celular pela web) | E2E em viewport mobile |
| RNF7 | Todo texto via i18n (pt-BR padrão) | Lint `i18next/no-literal-string` |
| RNF8 | Lint, typecheck e testes verdes antes do merge | CI obrigatório na `main` |
| RNF9 | Cálculo, parcela, transferência, recorrência e projeção com teste | tecnico.md › Regra 12 |
| RNF10 | Dados recuperáveis: backup diário do Supabase | Configuração do projeto Supabase |

Fora de escopo: offline-first.

---

## Critérios de pronto do MVP

- [ ] API publicada e respondendo `/health` em URL pública
- [ ] Web publicada no Cloudflare apontando para a API publicada
- [ ] Instalador Electron gerado a partir de uma tag
- [ ] RF1–RF8 verificados por E2E contra o ambiente publicado
- [ ] 30 dias seguidos de uso real, sem voltar para a planilha
- [ ] Saldo das contas e faturas batendo com o banco no fim do período

---

## Perguntas em aberto

- Hibernação do Render gratuito: aceitável para uso diário? (cold start medido: > 60 s)
- Configuração do Render não está versionada no repo (sem `render.yaml`).
- Electron: assinar o instalador (evita alerta do Windows) ou não por enquanto.
