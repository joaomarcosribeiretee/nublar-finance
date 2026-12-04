# 0006 — Cartões de terceiros

Data: 2026-12-04 · Status: aceita (issue #47)

## O que é

Um cartão pode ser **meu** (`OWN`, padrão) ou **de terceiro** (`THIRD_PARTY`): o cartão de outra pessoa que eu uso de vez em quando, como o do meu pai.

- `CreditCard.ownership`: `OWN` | `THIRD_PARTY`.
- `CreditCard.ownerName`: titular, ex.: "Pai". Obrigatório em cartão de terceiro; vazio no meu.
- `CreditCard.monthlyCap`: teto mensal opcional que eu me dou para esse cartão. Só existe em cartão de terceiro.
- Cartão de terceiro **não tem conta pagadora**: quem paga a fatura é o titular. A validação (`creditCardSchema`) zera `paymentAccountId` nesses cartões.

## Regra central: não é dinheiro meu

Lançamentos, parcelas e recorrências em cartão de terceiro **não entram** em nada que soma o meu dinheiro:

- Início: KPIs, despesas do mês, faturas abertas, próximos compromissos.
- Análises: fluxo, categorias, poupança, fixo/variável, compromissos futuros.
- Orçamentos.
- Patrimônio e dívida de cartão (`cardDebt`), inclusive por instituição.
- Calendário e saldo previsto (projeção).

O filtro vive **num lugar só**: `apps/api/src/ledger/scope.ts` (`ownCardScope`, `ownCardsOnly`), aplicado pelo `LedgerService`:

- `entries(userId)` devolve só o que é meu. `entries(userId, 'all')` inclui terceiros e só é usado nas telas de um cartão específico (fatura, painel, lista de cartões).
- `cards(userId)`, `rules(userId)` e `recurringRows(userId)` devolvem só cartões, recorrências e ocorrências minhas.
- As poucas consultas diretas que alimentam totais (pendentes do resumo, eventos do calendário) usam o mesmo `ownCardScope`.

Tela nova que soma dinheiro deve partir do `LedgerService`. O teste `ledger/third-party.spec.ts` roda cada tela de totais com e sem um cartão de terceiro cheio de movimento e exige o mesmo resultado.

## Onde ele aparece

- **Lançar é igual**: formulário de lançamento, compra parcelada e recorrência listam todos os cartões; os de terceiro com o selo "do <titular>".
- **Cartões**: seção separada "Cartões de terceiros", fora dos totais da tela.
- **Faturas**: com o selo e sem "pagar com conta minha". A ação é **"Marcar como paga pelo titular"**, que cria um `CARD_PAYMENT` com `accountId` nulo: quita a fatura sem mexer em conta minha.
- **Lançamentos**: com o selo e um filtro "Com terceiros / Só meus".
- **Painel do cartão** (detalhe): gasto na fatura do mês × teto, com a mesma barra e os mesmos limiares dos orçamentos (alerta em 80%, estourado acima de 100%); quanto ainda cabe; gasto por categoria; histórico dos últimos 6 meses. O gasto conta tudo que está na fatura, inclusive cobranças previstas.

## Acerto com o titular

"Devolvi ao titular" cria uma **despesa minha** na conta e categoria escolhidas, **sem** ligação com o cartão (senão o filtro a tiraria das contas). Só esse valor passa a contar como gasto meu.

## Converter

Trocar um cartão entre meu e de terceiro é uma edição do cartão: nada é apagado, e as telas recalculam a partir do campo `ownership`. Ao virar de terceiro, a conta pagadora é removida; ao voltar a ser meu, o teto e o titular são limpos.

## Fora do escopo

- Dividir uma mesma compra entre mim e o titular.
- Controlar quanto ainda devo ao titular (saldo do acerto).
