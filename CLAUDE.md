# Nublar: regras para agentes

@AGENTS.md

Antes de qualquer tarefa, leia o que se aplica:

- [SPEC.md](SPEC.md): onde o MVP roda, requisitos (RF/RNF) e critérios de pronto.
- [docs/tecnico.md](docs/tecnico.md): stack, arquitetura e a seção **Regras para agentes**, que vale sempre.
- [docs/decisions/](docs/decisions/): regras financeiras já decididas. Regra que não está escrita não se inventa; se a dúvida muda dinheiro, pergunte.
- [docs/design/README.md](docs/design/README.md): identidade visual e o fluxo de design.

Fale com o usuário em português. Commits, PRs e comentários de código seguem o padrão do repositório.

---

## 1. Antes e depois: analisar antes de mudar

Tarefa complexa **não começa pelo código**. Complexa é qualquer uma destas:

- mexe em mais de 3 arquivos;
- muda schema do banco, migration ou contrato da API;
- muda regra financeira, cálculo, parcela, fatura, recorrência ou projeção;
- cria tela nova ou muda navegação;
- muda arquitetura, dependência ou configuração de deploy.

Nesses casos, responda primeiro com:

1. **Hoje:** como o fluxo ou o dado funciona agora, com `arquivo:linha`.
2. **Arquivos afetados:** a lista completa, inclusive testes, migrations e docs.
3. **Depois:** como fica, lado a lado com o "hoje".
4. **Riscos:** o que pode quebrar e como será verificado.

E **espere a aprovação** antes de editar. Tarefa simples (um arquivo, sem regra de negócio) dispensa isso: diga em uma linha o que vai mudar e faça.

## 2. Design antes do código

Tela nova ou mudança visual: desenhe no Paper (arquivo **Nublar**, tokens já cadastrados) em 390 px e 1440 px, mostre antes e depois lado a lado, e só implemente depois da aprovação. Cores só pelos tokens de `apps/desktop/src/styles/tokens.css`.

## 3. Toda funcionalidade nova nasce com teste de QA

Além dos testes de unidade (regra 12 do `tecnico.md`), **toda funcionalidade que o usuário vê ganha um teste no agente cliente** (`qa/tests/`), no mesmo PR.

- **Escreva o teste a partir do requisito, não do código.** Leia a issue, o SPEC e a decisão; descreva o que o usuário faz e o que ele precisa ver. Não abra o componente para descobrir o que testar.
- **Commit separado** (`test(qa): ...`), antes ou depois do código, nunca misturado.
- Siga as regras de `qa/README.md`: só a conta de QA, seletores de usuário, apaga o que criou, valores com conta fácil de conferir.
- Atualize a tabela de cobertura do `qa/README.md`.
- Requisito novo que não está no SPEC: adicione no SPEC (novo `RF`) no mesmo PR.
- Mudou um comportamento que já tinha teste de QA: o teste muda junto, e o PR explica por quê.

**Nunca** altere ou apague um teste de QA que está falhando só para ele passar. Teste de QA falhando significa app errado até prova em contrário; se o teste estiver mesmo errado, explique no PR e peça confirmação.

O PR só está pronto com o comentário do QA ✅ no preview.

## 4. Git

- Trabalho sempre em branch, nunca direto na `main`. PR com descrição de como testar.
- Não faça merge nem feche issue: o humano faz.
- Antes de commitar, `git status`: commite só o que é seu. Outra sessão pode estar mexendo na mesma pasta.

## 5. Verificar antes de dizer que terminou

Rode `pnpm lint`, `pnpm typecheck` e `pnpm test` (ou os do pacote alterado, via `pnpm turbo ... --filter`). Diga o que rodou e o resultado. O que não foi verificado, diga que não foi.

## 6. Sessões em paralelo

Tarefas independentes rodam em sessões separadas, cada uma com contexto pequeno e focado.

- **Uma sessão, uma tarefa, um worktree, uma branch.** Nunca duas sessões na mesma pasta. Crie o worktree a partir da `main` atualizada (`git fetch` antes).
- **Divida por área**, para as sessões não mexerem nos mesmos arquivos:
  - API: `apps/api/`
  - Telas: `apps/desktop/`
  - QA: `qa/`
  - Docs: `docs/`, `SPEC.md`
- **Contrato primeiro.** Mudança em `packages/validation` ou `packages/types` vai sozinha num PR pequeno. As sessões de API e de tela começam depois do merge dele.
- **Branch antiga, `main` nova:** se a `main` recebeu mudança de configuração (env, CI, deploy) depois que a branch nasceu, faça `git merge origin/main` antes de confiar no QA.
- **O estado mora no PR, não na conversa.** Ao parar ou trocar de sessão, deixe na descrição do PR ou na issue: o que foi feito, o que falta e como testar. A próxima sessão lê isso, não o histórico.
- **`git stash` é compartilhado** entre worktrees: nunca use `git stash`/`git stash pop` sem nome. Prefira um commit WIP.
- Contexto ficando grande numa tarefa longa: atualize o PR e comece uma sessão nova.
