# QA: agente cliente

Testa o Nublar **publicado** como um usuário de verdade: abre a URL, clica, lê a tela. Não importa nada de `apps/` nem de `packages/` e fica fora do workspace pnpm.

Por quê: teste escrito junto com o código tende a confirmar o que o código já faz. Este aqui só sabe o que a SPEC promete.

## Regras

1. **Nunca a conta pessoal.** Só a conta de QA (`QA_EMAIL`). A API filtra tudo pelo usuário logado; dados de outra conta não aparecem nem mudam.
2. **Limpa o que cria.** Teste que cria lançamento, conta ou cartão apaga no fim.
3. **Seletores de usuário:** texto visível, `getByRole`, `getByLabel`. Nada de classe CSS ou id interno.
4. **Separação:** funcionalidade nova traz o teste de QA no mesmo PR, mas em **commit separado** e escrito a partir do requisito (issue, SPEC), nunca do código. Teste de QA falhando significa app errado até prova em contrário: não altere o teste para ele passar sem explicar no PR. Regra completa no [CLAUDE.md](../CLAUDE.md).
5. **Cada requisito da [SPEC](../SPEC.md) vira um arquivo** (`rf3-lancamento.spec.ts`, …) quando for coberto.

## Rodar

```bash
cd qa
pnpm install --ignore-workspace
pnpm exec playwright install chromium
cp .env.example .env   # preencha QA_EMAIL e QA_PASSWORD
pnpm test
```

Sem `QA_EMAIL`, só rodam os testes de visitante. A primeira execução pode levar ~1 min: o `warmup` acorda a API no Render.

Projetos: `mobile` (tela de iPhone 13 no Chromium) e `desktop` (1440×900). Relatório com vídeo e trace das falhas: `pnpm report`.

## Cobertura

| SPEC | Teste |
|---|---|
| RF1 entrar | `smoke.spec.ts`, `auth.setup.ts` |
| RF6 Início | `smoke.spec.ts` (mínimo) |
| RNF6 375 px sem rolagem lateral | `smoke.spec.ts` |
| RF2–RF5, RF7, RF8 | a fazer |
