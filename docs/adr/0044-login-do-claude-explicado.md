# ADR 0044 — Falha de login do Claude explicada pelo próprio A.P.O.L.O.

- **Status:** aceita
- **Data:** 2026-11-30

## Contexto
Em 30/11/2026 o autodesenvolvimento parou por "limite de custo". Perguntado onde
esse limite estava definido, o A.P.O.L.O. respondeu com um erro de autenticação,
sem dizer onde tentou entrar nem como resolver, e o autodesenvolvimento seguiu
quebrado.

As duas coisas têm a mesma raiz de explicação: o agente de tarefas
(`bridge/server.mjs`) e o do autodesenvolvimento (`bridge/autodev/agente.mjs`) usam
o Claude Agent SDK, que entra com o login do `claude` neste Mac, sem chave de API.
Quem responderia "onde está o limite?" é esse mesmo agente; com o login fora, ele
não tinha como responder, e o texto cru do SDK ("Invalid API key · Please run
/login", ou um processo que saiu com código 1) chegava à voz.

O limite de custo era o `maxBudgetUsd` do autodesenvolvimento
(`APOLO_AUTODEV_ORCAMENTO_USD`, padrão 10 dólares por pedido), uma estimativa do
SDK que valia mesmo com assinatura e que o Ricardo nunca pediu.

## Decisão
- `bridge/loginDoClaude.mjs` reconhece a falha de login sem depender do agente:
  pela marca `error: 'authentication_failed'` do SDK na resposta do assistente ou
  pelo texto do resultado e das exceções.
- O agente de tarefas e o do autodesenvolvimento trocam o erro cru por uma frase
  que diz onde é o login (o do Claude Code neste Mac) e como refazer (`claude` e
  `/login` no Terminal, ou `claude setup-token` e `CLAUDE_CODE_OAUTH_TOKEN` no
  `.env.local`). No autodesenvolvimento, isso é a parada `login`.
- O orçamento em dólares sai do autodesenvolvimento (decisão do Ricardo,
  01/12/2026): sem `maxBudgetUsd` nem `APOLO_AUTODEV_ORCAMENTO_USD`. Os limites
  que ficam são as voltas (`APOLO_AUTODEV_TURNOS`, com uma continuação) e o prazo
  (`APOLO_AUTODEV_LIMITE_MIN`).
- O A.P.O.L.O. **não refaz o login**: entrar na conta exige o navegador e a decisão
  do Ricardo, e nenhuma credencial passa por ele.

## Consequências
- A voz explica as duas falhas mesmo com o agente fora.
- Um token de `claude setup-token` no `.env.local` deixa a ponte independente da
  sessão do `claude` no Terminal; a ponte já passa o `.env.local` ao SDK.
- Falta: avisar a falha de login pelo H.E.R.M.E.S. e mostrá-la na aba SISTEMAS
  (C.O.R.E. degradado) antes do primeiro pedido falhar.
