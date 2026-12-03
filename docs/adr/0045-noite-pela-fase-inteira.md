# ADR 0045 — A noite pela fase inteira, sem teto de voltas, e a Fase 4 em `fase-4.0`

- **Status:** aceita
- **Data:** 2026-12-03
- **Revisa:** ADR 0040 (modo noturno) e ADR 0016 (nomes de branch)

## Contexto
As duas branches da Fase 3.7 pararam no meio. A navegação do A.T.L.A.S. foi feita
numa noite do autodev que estourou o teto de 10 dólares com 76 voltas e deixou um
commit "Incompleto". O Ricardo já tinha mandado tirar o orçamento (01/12/2026, ADR 0044),
mas essa decisão ficou presa na outra branch da 3.7.

Em 03/12/2026 ele decidiu que o que a 3.7 deixou vira a **Fase 4.0** e que, com a
`fase-3.8/pulso-firme` integrada, vai só dizer à `main`: "inicia a fase 4.0 em modo
noturno, sem limite de turnos", sem ditar os itens de novo. Até aqui, a noite só
aceitava números de item ou pedidos inteiros, tinha teto de 80 voltas (com uma
continuação) e 30 minutos por item, e a fase nova começaria em `fase-4/`.

## Decisão
- **A fase ou a etapa inteira.** Em `modo_noturno` com `planejar`, um item pode ser
  "fase 4.0" (a etapa do backlog cujo título traz "Fase 4.0") ou "etapa 8": vira
  todos os itens abertos dela, na ordem (`itensDoGrupo`, em `bridge/autodev/noite.mjs`).
  Sem `maximo`, cabe a etapa inteira, até o teto de 10 itens da noite.
- **O contexto da etapa vai junto.** O texto entre o título da etapa e o primeiro item
  vai no pedido de cada item (`contexto`, em `backlogDoRoadmap` e `pedidoDaTarefa`). É
  ali que a etapa diz de onde partir e o que já foi feito.
- **Sem limite de voltas, só se ele pedir.** `sem_limite` em `planejar` (a voz só o
  passa se ele disser "sem limite de turnos" ou "de voltas") tira o `maxTurns` do
  agente e troca o prazo de 30 minutos do item pela hora de parar da noite. As outras
  travas ficam: as 3 tentativas por item, a hora de parar, a observação no ar, as
  `TRAVAS_DA_NOITE` e o gate. De dia, a voz não tem esse caminho: só a noite manda
  `limites` ao autodev. `APOLO_AUTODEV_TURNOS=0` faz o mesmo para todo pedido.
- **A Fase 4 começa em `fase-4.0/`.** `APOLO_AUTODEV_FASE` aceita `4.0`: a primeira
  branch nova é `fase-4.0/<nome>`, e a seguinte, `fase-4.1/<nome>`. Com `4`, segue
  `fase-4/<nome>` (ADR 0016). O `.env.local` dele já está em `4.0`.
- **O código da 3.7 fica guardado em tags locais** (`fase-3.7-navegacao` e
  `fase-3.7-login`), para sobreviver à limpeza das branches.

## Consequências
- "Inicia a fase 4.0 em modo noturno, sem limite de turnos" vira um plano de 5 itens
  (Etapa 8 do roadmap), lido em voz e começado com o "confirmo".
- Uma noite sem teto pode gastar mais da assinatura; o freio passa a ser a hora de
  parar e as tentativas.
- Mudar o título da etapa ("Fase 4.0") muda o que a voz encontra.
