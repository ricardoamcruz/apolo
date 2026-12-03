# ADR 0042 — Voz firme: o modelo que responde, o sinal de vida e o caos

- **Status:** aceita
- **Data:** 2026-12-03

## Contexto

Em 03/12/2026 o Ricardo relatou que o A.P.O.L.O. "perde autenticação e não consegue
explicar por quê", não acorda quando é chamado ou acorda e a voz cai. Os logs de voz
de 24/11 a 03/12 (`~/.apolo/logs/voz-*.log`) mostraram três causas:

1. **O Google abre o socket e nunca confirma a sessão** ("0 mensagens recebidas"): 50
   vezes em 01/12 e 8 vezes em 03/12, em episódios de minutos (o de 01/12 durou quase
   uma hora). Cada tentativa esperava 12 s. Uma sonda deste Mac contra o Google, com a
   mesma configuração, confirmou em ~0,6 s nos dois modelos fora desses episódios, e
   7 sessões simultâneas abriram: não é limite de sessões nem a configuração.
   O problema era a recuperação: o modelo reserva (`gemini-2.5-flash-native-audio`)
   só entrava na *surdez* (ADR 0035), nunca numa sessão que não abre. E cada chamado
   pelo nome (`wake`) e cada recarga pedida pela Fênix voltavam ao modelo principal e
   zeravam a contagem. Quanto mais ele chamava, mais insistia no modelo travado. Em
   01/12, nenhuma tentativa usou a reserva.
2. **"Session closed due to client inactivity" (1008)**: sem nada do cliente por
   ~120 s, o Google fecha a sessão. Em espera, com o microfone fechado, isso gerava
   até 152 reconexões por dia, e cada uma era uma chance de travar como no item 1.
3. **O aviso não dizia de quem era o problema**: toda falha virava "A voz não
   conectou", e o motivo ficava só no log.

## Decisão

- **O modelo que responde** (`criarEscolhaDeModelo`, `src/lib/voz/surdez.ts`): uma
  escolha só para a página (`src/lib/realtime.ts`). Uma falha ao abrir passa ao modelo
  seguinte, e ele fica lá; chamar pelo nome ou recarregar não volta ao travado. O
  principal ganha outra chance depois de 10 min. Dentro da sessão, uma retomada que
  não confirma também troca de modelo (`src/lib/voz/gemini.ts`).
- **Prazo de confirmação de 6 s** (`CONFIRMACAO_MS`): em 438 confirmações medidas, a
  mais lenta levou 3,6 s (p99 de 2,2 s).
- **Espera máxima entre tentativas de 15 s** (era 30 s).
- **Sinal de vida**: sem nada enviado por 30 s, a interface manda
  `realtimeInput.audioStreamEnd`. É a verdade com o microfone fechado ou em silêncio,
  não gasta cota e não faz o modelo responder. Medido em 03/12: sem ele, a sessão
  fechou aos 121 s; com ele, seguiu aberta.
- **O aviso diz o motivo** (`avisoDoMotivo`): chave recusada, ponte fora, Google que
  aceitou a chave mas não respondeu, sem internet ou cota. Nunca leva jargão.
- **Engenharia do caos**, como o Chaos Monkey da Netflix: com `APOLO_CAOS=0.3` no
  `.env.local`, a ponte manda à interface (nunca ao celular) a chance de sabotar cada
  conexão de voz. São três tipos, todos já vistos no log: `trava` (o setup não é
  enviado e o Google não confirma), `queda` (a conexão cai entre 5 e 30 s depois de
  abrir) e `chave` (token inválido). Cada sabotagem vai ao log como `caos:`.
  Desligado por padrão. `scripts/caos.test.mjs` simula a política contra um Google
  que trava e cobra os limites: com o principal travado e o Ricardo chamando a cada
  5 s, a voz volta em menos de 15 s; com 30% das conexões sabotadas, 95% das
  recuperações levam menos de 25 s; e ela sempre volta.

## Consequências

- Um episódio de 3.8 travado custa segundos, não uma hora. Na reserva, a transcrição
  é pior (ADR 0035); por isso o principal volta depois de 10 min.
- Sem as ~150 reconexões diárias em espera, sobra a retomada de quando o Google
  derruba a conexão por conta própria.
- Validação no Mac: `APOLO_CAOS=0.3 npm start`, uma conversa de alguns minutos e a
  leitura de `~/.apolo/logs/voz-<data>.log`. Cada linha `caos:` tem de ser seguida
  de "sessão confirmada". Depois, tirar o `APOLO_CAOS`.
- A escuta do nome (Web Speech API do Chrome) depende da rede do Google e ainda erra
  com `network` em quedas de rede; isso fica fora desta ADR.
