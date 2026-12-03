# A.P.O.L.O. — guia para agentes de IA

> **A**ssistente **P**reditivo **O**peracional **L**ogístico e **O**timizado.
> Assistente pessoal do Ricardo, inspirado no JARVIS e na I.A. de *Horizon Zero Dawn*:
> um **core** pequeno e confiável que cresce por **módulos plugáveis**.

Este arquivo é lido automaticamente por Claude Code (via `CLAUDE.md`), Gemini CLI
(via `GEMINI.md`), GitHub Copilot e outros agentes. Ele é o ponto de entrada; o
detalhe está em `docs/`.

## Leia antes de qualquer tarefa

| Arquivo | Quando ler |
|---|---|
| `docs/00-visao.md` | Sempre, uma vez por sessão: o que é o A.P.O.L.O e seus princípios |
| `docs/01-requisitos.md` | Antes de implementar qualquer funcionalidade (IDs `RF-*`, `RNF-*`) |
| `docs/02-arquitetura.md` | Antes de mexer no core, em providers de IA, canais ou voz |
| `docs/03-modulos.md` | Antes de criar ou alterar um módulo plugável |
| `docs/04-base-jarvis.md` | Antes de alterar código herdado (`bridge/`, `src/`) |
| `docs/05-roadmap.md` | Para saber em que fase estamos e o que vem depois |
| `docs/06-ambiente-mobile.md` | Antes de mexer em `apps/mobile` ou no ambiente Xcode/Android |
| `docs/adr/` | Decisões tomadas (ADRs). Não contrarie uma ADR aceita sem criar outra |

## Estado atual

- **Fase 0 — Fundação: concluída** (02/11/2026), exceto o Android, adiado.
  Próxima: **Fase 1 — Core**. Ver `docs/05-roadmap.md`.
- **Fase 2 encerrada (17/11/2026, decisão do Ricardo):** a última branch dela foi
  `fase-2.10/lapidacao`. A Fase 3 começou com `fase-3.1/terra-a-vista` (a pedido
  dele, já em 3.1); a atual é `fase-3.6/vigilia-e-ancora`, e a próxima,
  `fase-3.7/<nome-criativo>` (ADR 0016).
- **Pendências em etapas:** o que está aberto fica em "Pendências em etapas", no
  topo de `docs/05-roadmap.md` (08/11/2026): validar, Horizon, contexto e
  comunicação, o que está bloqueado e a Fase 1. Comece por lá.
- **Próxima versão:** 6 pontos do backlog têm prioridade sobre a ordem das fases
  (seção "Próxima versão" de `docs/05-roadmap.md`, RF-15 a RF-20). O primeiro,
  limpar a tela por voz (RF-16), está feito desde 03/11/2026.
- **Conversa contínua (ADR 0024):** o nome abre uma janela de 20 s
  (`src/lib/conversa.ts`), e só uma resposta ou tarefa a reabre. Ouvir alguém não
  reabre: não volte a zerar o prazo em `onSpeechStart`. Uma fala ainda sem resposta
  (`decidindo`) segura a janela por até 20 s: fechar o microfone antes engole a
  resposta do Gemini. No celular, em espera, a sessão fica muda (`silenciar`) até
  a frase trazer o nome.
- **Comandos por voz (ADR 0023, RF-20):** cada tecla da interface tem uma linha em
  `bridge/comandos.mjs`, que vira a lista que a voz explica; tecla nova entra lá, e
  `test/comandos.test.mjs` cobra. Teclas e voz usam a mesma função para popups
  (`src/lib/comandosDePopup.ts`). A voz não vê a tela: o que está aberto chega a ela
  por `telaAgora()`, no fim de `executar_tarefa` e em popups "listar". Cancelar sai
  da transcrição (`src/lib/comandos.ts`), e ligar a câmera confere a fala do
  Ricardo: nunca dependa só do modelo para isso.
- **Sub-módulo git (ADR 0014):** `bridge/git.mjs` dá ao A.P.O.L.O. as ferramentas
  `git_*` sobre o próprio repositório — ler o estado e o histórico (`git_log`, que é
  o "git log" pedido por voz: não há terminal livre), commitar numa branch e
  abrir pull request para a `main`. Commitar e propor merge exigem
  `npm start -- --writes`; merge, push na `main` e `--force` não existem.
- O código ainda é o fork do JARVIS (`bridge/`, `src/`), já renomeado para
  A.P.O.L.O. e em pt-BR (persona, ativação "Apolo", voz masculina do sistema).
  O core (`core/`) ainda não existe. Variáveis de ambiente seguem `JARVIS_*`.
- **Identidade visual (ADR 0013, revisada em 12/11/2026):** paleta ciano (a de
  sempre), núcleo **Enxame** (esfera de pontos em faixas que giram em sentidos
  alternados, `src/scene/Enxame.tsx`, o mesmo `enxameVertex` no app do iPhone),
  marca **Lira** (só o favicon desde 13/11/2026: o cabeçalho ficou só com o nome,
  e o desenho segue em `src/ui/icones.tsx` para uso futuro) e um ícone por sistema na aba SISTEMAS
  (`src/ui/icones.tsx`; ícone novo entra lá). Cor e tipografia são tokens no
  `:root` de `src/index.css` (`--interface`, `--bg`, `--font-ui`, `--font-mono`) —
  CSS novo usa os tokens, não valores escritos à mão. A cor por fase fica em
  `phaseColor`/`accentFor()` (`src/store.ts`), porque a cena 3D e o HUD precisam da
  mesma resposta. O anel antigo segue como estilo (`ring`, `sphere`, `wire`) que o
  agente pode pedir. Faltam as fontes locais (item 2.3) e os ícones no app.
- **App mobile (ADR 0019):** `apps/mobile` (Expo SDK 58, RN 0.88, bundle
  `com.ricardocruz.apolo`, Personal Team `9F2MVYQ9SF`). Ele ouve e responde por
  voz, como o PC, sem conversa escrita, pelo H.E.R.M.E.S. (`hermes/`, porta 8788 com
  token, só com o canal e a mídia dos popups, publicada pelo Tailscale). Desde a
  ADR 0030 ele tem a autonomia do PC no core (e o bom dia sem música, pela ADR
  0037): backlog, autodesenvolvimento e Fênix
  (rotinas e scripts bash), com as mesmas travas e a confirmação falada conferida na
  transcrição do microfone do celular; sem botões, ele confirma dizendo "confirmo". A
  voz (`src/lib/voz/celular.ts`) e os `Panels` e `Blades` da web são compilados por
  `npm run popups` e rodam numa WebView; os shaders ficam em `src/scene/shaders.ts`.
  Mudar esse código muda o app. Popup é só para conteúdo visual, nunca para a
  resposta. `ios/` e
  `popups.gerado.ts` são gerados: não edite. CocoaPods usa o
  Ruby portátil do Homebrew (`manual/setup-mobile.command`); no Homebrew,
  Intel + macOS 26 compila LLVM por horas — sempre responder `n`.
- **Telemetria e direção (ADR 0020):** o app grava tempos no Mac por `telemetria`
  (`bridge/telemetria.mjs`, `npm run logs:celular`), nunca a fala. A voz só funciona
  com o app na tela: ao ir para segundo plano ela desliga, e não há
  `UIBackgroundModes` (revisão da ADR 0020). CarPlay nativo exige conta paga e
  aprovação da Apple; o espelhamento não existe. No celular, as partículas usam
  `particlesOrbitVertex`, e o shader do PC fica como está. O círculo do app é
  desenhado na densidade da tela, sem reduzir e ampliar o `GLView` (ADR 0032).
- **Cores e HTTPS (ADR 0021):** a cor por atividade vem de `src/lib/estados.ts`, para
  web e app (ouvindo verde, processando amarelo, script lilás, código vermelho, pausa
  azul claro); não escreva cor de estado à mão. Toda conexão é HTTPS: a página fica em
  `https://localhost:5173`, a ponte só aceita origem `https`, e `npm run https` confia
  no certificado de `~/.apolo/tls`.
- **Extensão entre dispositivos (ADR 0022):** `bridge/extensoes.mjs` é só a tomada;
  nenhuma extensão está registrada. O que vier por ela passa pelo gate.
- **Em Espera (ADR 0017):** é a fase `dormant`, por Esc, ociosidade ou voz
  (`dormir`: "em espera", "já volto", "boa noite" de despedida). Nela, só o nome
  ou Espaço acordam: `src/lib/chamada.ts` usa a Web Speech API, com o microfone do
  modelo fechado. `ignorar_fala` é como ele fica calado quando a fala não é para ele.
  O visual de espera (círculo compacto e agrupado, popups na bandeja) é só para a
  espera **pedida** (`dormir` ou Esc, `esperaPedida` no store); a automática, por
  silêncio, fecha o microfone e deixa a tela igual. Componentes visuais leem a fase
  por `faseNaTela()` (`src/store.ts`), não por `phase`. Com os popups do bom dia na
  tela, a conversa fica aberta por até 3 minutos.
- **Nomes dos sistemas (ADR 0018):** cada sistema plugável ganha um nome próprio,
  no espírito de GAIA (*Horizon Zero Dawn*): criativo, fácil de falar, ligado ao
  tema e interessante, nesta ordem, escrito com pontos como C.O.R.E. O canal do
  celular é H.E.R.M.E.S. e a guardiã é F.Ê.N.I.X. (`src/lib/sistemas.ts`). Servidor MCP do Claude Code que não
  serve ao A.P.O.L.O. sai por `APOLO_MCP_IGNORAR` no `.env.local`, sem citá-lo no repositório.
- **Aba SISTEMAS (ADR 0018, RF-56):** só aparece pela tecla `D` ou por voz
  (`diagnostico`). Tudo o que o A.P.O.L.O. usa para rodar é uma linha só, C.O.R.E.;
  skills, extensões, APIs e conectores futuros entram como outras linhas em
  `src/lib/sistemas.ts`. Degradado usa `--alerta` (`contrastante()` em `src/lib/cor.ts`),
  nunca uma cor fixa. Popups viram quadradinhos ao entrar em espera (`BladeTray`).
- **Exibição (RF-57):** ponte e chat só aparecem se pedidos por voz; a escolha fica
  em `~/.apolo/preferencias.json` (`bridge/preferencias.mjs`). A ponte reaparece
  sozinha com proposta ou teste em aberto: nunca esconda o botão Confirmar.
- **Voz própria:** pendente; o usuário quer usar o "Voice Studio" (ferramenta a
  confirmar). ADR nova quando definida.
- **F.Ê.N.I.X., H.E.R.M.E.S. e A.P.O.L.O. independentes (ADR 0025):** `npm start`
  é a F.Ê.N.I.X. (`fenix/`, lê `fenix.config.json`): sobe a ponte, a interface e o
  H.E.R.M.E.S., reinicia o que cair ou travar, troca de versão com rollback
  (`fenix/src/versoes.mjs`, o antigo supervisor), atualiza a `main` e roda rotinas
  fixas e scripts bash, que só rodam com `--writes` e a confirmação do Ricardo, e
  nunca com uma versão sem revisão no ar. O H.E.R.M.E.S. (`hermes/`) é a porta do
  celular e repassa a conversa à ponte em `/hermes`; o que o celular pode pedir é
  decidido em `bridge/hermes.mjs`. **Nenhum dos três importa código do outro**:
  só conversam por WSS com token, para poderem ir a repositórios e máquinas
  diferentes, e os testes cobram isso. A proteção do `fenix.config.json` tem de
  bater com `bridge/autodev/politica.mjs` (`test/fenix.test.mjs`). Estado,
  transição, token e eventos ficam em `~/.apolo/fenix/`.
- **Pacto A.P.O.L.O. ↔ F.Ê.N.I.X. (ADR 0028, RF-67):** ele conversa, mostra e muda o
  próprio código; ela cuida da máquina e da versão no ar ("QUEM FAZ O QUÊ" em
  `bridge/realtime.mjs`). A Fênix passa a quem sobe `FENIX_PID` e `FENIX_RENASCER` (a
  receita: comando, pasta, `fenix.log`, `renascimentos.log`, variáveis dela); se ela
  morre, a ponte (`bridge/renascer.mjs`, sensível) a sobe de novo, solta, e sai; três
  vezes em 10 min, desiste. Ctrl-C não ressuscita. `test/resiliencia.test.mjs` roda
  isso com a Fênix real e uma ponte mínima (`test/resiliencia/ponte.mjs`): mudou a
  Fênix, o cliente ou o renascimento, rode `npm run test:resiliencia`. Prazos da Fênix
  podem vir de `tempos` no `fenix.config.json`. Sem nenhuma interface ligada à ponte
  por 45 s, o `/health` diz voz "sem interface" (`bridge/relatoDaVoz.mjs`) e a Fênix
  avisa para recarregar a janela; a página nunca desiste de religar à ponte.
- **Asas próprias (ADR 0029):** toda troca de versão e a atualização da `main`
  passam por `conferirCopia` (`fenix/src/versoes.mjs`): motivo exato quando não dá
  (arquivos, operação do Git pela metade, branch que não existe), Git com prazo e
  sem pedir senha, `fetch` + `merge --ff-only` conferidos, e nenhum caminho deixa os
  serviços desligados. Arquivo não rastreado só barra se o alvo o sobrescrever. O
  H.E.R.M.E.S. e a A.U.R.O.R.A. sobem sozinhos (`npm run hermes`, `npm run aurora`),
  sobrevivem à morte da Fênix (`src/saidas.mjs` de cada um) e são **adotados** quando
  ela volta (`"independente": true` no `fenix.config.json`). O contrato entre eles é
  `GET /saude` e os WSS com token: a ponte mede a saúde dos dois sozinha
  (`bridge/sondas.mjs`). De pé com uma parte quebrada, o serviço responde
  `degradado: "<motivo>"` no `/saude` (a A.U.R.O.R.A. confere de verdade o acesso ao
  YouTube a cada 10 min), e a aba SISTEMAS e a voz mostram o motivo. Não ponha estado
  de um deles só no relato da Fênix.
- **Notificações (ADR 0027, RF-66):** o H.E.R.M.E.S. é a central: serviços pedem por
  WSS em `/notificacoes` (porta local 8792, `APOLO_NOTIFICAR_TOKEN`) e ele entrega na
  central do macOS (`osascript`, com argumentos, nunca interpolados) e no iPhone pelo
  ntfy (`APOLO_NTFY_TOPICO`, que é segredo). Botões são endereços de uso único na porta
  do celular (`/acao/<token>`) e voltam só a quem pediu. O tópico `<tópico>-mac` leva
  ao Mac o que o Ricardo publicar pelo celular. Notificação nunca leva segredo nem
  conteúdo pessoal: o ntfy.sh vê o texto. Também nunca leva exceção, rastro de erro,
  código ou saída de comando, só frases para ele: o detalhe técnico fica no log
  (`~/.apolo/fenix/rotinas/<rotina>.log`, `eventos.log`), e `textoDoAviso`
  (`fenix/src/avisos.mjs`) barra o que escapar. Uma rotina explica a própria falha
  numa última linha que começa com "✖", e é essa linha que vai no aviso. A Fênix avisa versões, quedas e rotinas.
- **Avisos de ida (ADR 0039):** quem só avisa, sem botão e sem conexão para manter,
  usa `POST /notificar`, na mesma porta e com o mesmo token (`CAMINHO_DE_UM_AVISO`,
  em `hermes/src/notificacoes.mjs`). É assim que o A.P.O.L.O. (`bridge/avisos.mjs`)
  avisa o fim do autodesenvolvimento — em teste, para revisão ou sem terminar, nunca
  o que parte dele na frente da tela — e a A.U.R.O.R.A.
  (`modules/aurora/src/avisos.mjs`) avisa a música do bom dia que quebrou ou voltou.
  Cada um tem o seu cliente: nenhum importa o do outro. Avisa-se a **mudança** de
  estado, nunca o estado, e o `textoDoAviso` de cada lado segue valendo.
- **A.U.R.O.R.A., o bom dia (ADR 0026, RF-55):** `modules/aurora/`, serviço à parte
  (porta 8791, token `APOLO_AURORA_TOKEN`) que a Fênix sobe. A cada "bom dia", a voz
  chama `bom_dia`: um trecho de rock das playlists do YouTube toca baixinho no tocador
  do canto (`src/ui/Tocador.tsx`, player oficial visível em 200×200, nunca baixar nem
  esconder; `musica` pausa ou abre a playlist no YouTube Music) e ela narra agenda (.ics),
  notícias por tema e GitHub. Playlists e os temas **padrão** em
  `modules/aurora/aurora.config.json`; os temas que valem hoje vêm dela (`GET
  /noticias`), porque o Ricardo os muda por voz (ferramenta `noticias`, ADR 0039:
  listar, tirar, incluir, quantas por tema e voltar ao padrão) e a escolha fica em
  `~/.apolo/aurora/noticias.json` (`modules/aurora/src/temas.mjs`) — nunca no arquivo
  do repositório, que sujaria a cópia no ar e barraria troca de branch e autodev.
  E-mail e To Do esperam um app registrado na Microsoft. Nada fora de `modules/aurora`
  importa o módulo. O bom dia abre em diagonal os popups de notícias, compromissos e
  desenvolvimento (`src/lib/bomDia.ts`, ids `bomdia-*`; o desenvolvimento vem de
  `bridge/desenvolvimento.mjs`). "Obrigado" sai da transcrição (`agradece`, em
  `src/lib/comandos.ts`): fecha tudo e entra em espera. Desde a ADR 0037 o bom dia
  também vale no celular, pelo core (`aurora` em `MENSAGENS_DO_CELULAR`), com a mesma
  narração (`instrucaoDoBomDia`) e os mesmos popups, **sem a música**: lá não há
  tocador, e a resposta passa por `semAMusica` (`bridge/aurora.mjs`). O Chrome só toca o iframe com
  som depois de um clique: `manual/subir-apolo.command` abre a interface com
  `--autoplay-policy=no-user-gesture-required`; fora dela, o tocador pede o clique.
- **Autodesenvolvimento (ADR 0011 e 0015):** com `npm start -- --autodev`, o
  A.P.O.L.O. altera o próprio código por voz ou chat, com confirmação, numa
  worktree em `~/.apolo/autodev`, **a partir da versão no ar** (a `main` ou uma
  branch de fase, ADR 0031). Depois das checagens, reinicia no código novo e fica
  **em teste, sem prazo**: aprovar vira **um commit da branch de trabalho, que
  segue no ar** (a própria branch de fase; partindo da `main`, uma `fase-x.y/nome`
  nova), e o próximo pedido soma outro commit; descartar, uma queda ou um
  `npm start` sem aprovação voltam à versão de onde ela partiu e apagam a branch
  de teste. A `main` nunca recebe commit direto: só pull request. `autodev/<id>` só existe durante o
  teste. O VS Code é opcional (`APOLO_AUTODEV_VSCODE=1`) e fecha sozinho. Arquivos
  sensíveis (`bridge/autodev/politica.mjs`) nunca entram em teste sem revisão.
  O agente pode rodar os testes na cópia (ADR 0038), e a conferência roda lint, tipos,
  build e `npm test`; ao aprovar, ele oferece o PR
  para a `main`, que só sai com o sim falado e `--writes` (revisão da ADR 0015).
  `desenvolvimento` com acao `backlog` lista "Pendências em etapas" numeradas
  (`etapa.posição`, contando os feitos); `propor` com `tarefa: "1.3"` faz o item
  inteiro como pedido (`pedidoDaTarefa`, em `bridge/desenvolvimento.mjs`). `registrar`
  (com `titulo` e `detalhe`) põe um bug relatado por voz na etapa de bugs, com commit
  só do roadmap na branch no ar; na `main`, ou com teste no ar, ele espera em
  `~/.apolo/bugs-pendentes.md` (`registrarBug`).
  Motivos de rollback ficam em `~/.apolo/fenix/eventos.log`.
- **Troca de branch (ADR 0038, RF-72):** só a Fênix troca a versão no ar, nos dois
  sentidos: `previa` e `trocar` (`fenix/src/versoes.mjs`), pela voz (`fenix`, acao
  `trocar`, com a lógica do sim em `src/lib/trocaDeVersao.ts`, sensível) ou por
  `npm run trocar -- 3.4`. Para uma `fase-x.y` há prévia e o sim falado; para a `main`,
  não. Ela observa e volta sozinha se quebrar, nunca apaga branch, e volta à `main`
  depois de 3 quedas da ponte em 5 min numa branch de fase. Ela esquece sozinha as
  cópias de trabalho (`git worktree`) sem pasta, e toda prévia e recusa vai ao
  `eventos.log`. A voz conta cada passo com a frase de `textoDoFimDaTroca`. O gate nega ao agente de
  tarefas o Git que muda a cópia do A.P.O.L.O. (`comandoMexeNaCopia`): nunca troque
  de branch por `executar_tarefa`, `git_*` ou script.
- **A voz que volta (ADR 0035, RF-71):** a interface religa a voz sempre, e percebe a
  sessão surda (`src/lib/voz/surdez.ts`): outra conexão, modelos de
  `APOLO_GEMINI_RESERVAS` e, por fim, a transcrição do navegador indo como texto
  (`transcrever`, em `chamada.ts`). Uma janela tem a voz por vez
  (`bridge/donaDaVoz.mjs`). O retrato é `bridge/relatoDaVoz.mjs`, que lê o **começo** dos
  textos de `logVoz`/`registrarVoz`: mudou um texto, confira lá. A Fênix recarrega a
  página, reabre a janela ou avisa (`fenix/src/voz.mjs`). Problema de voz vai em
  `avisoDeVoz`, sempre na tela; o log fica em `~/.apolo/logs/voz-*.log`, nunca com a fala.
- **Voz firme e caos (ADR 0042, RF-75):** a escolha do modelo é da página
  (`criarEscolhaDeModelo`, `src/lib/realtime.ts`): falhou ao abrir, a próxima vai no
  seguinte, e chamar pelo nome não volta ao travado. Confirmação em 6 s
  (`CONFIRMACAO_MS`), sinal de vida (`audioStreamEnd`) a cada 30 s sem envio, e o aviso
  vem de `avisoDoMotivo`. `APOLO_CAOS=0.3` sabota conexões de propósito; mudou a
  recuperação da voz, rode `node --test test/caos.test.mjs`.
- **A fala é marcada aqui (ADR 0036):** `src/lib/voz/detectorDeFala.ts` manda
  `activityStart`/`activityEnd`; o detector do Gemini fica desligado, porque deixava o 3.8
  surdo. Não volte a ligá-lo sem medir de novo.
- **Modo noturno (ADR 0040, RF-73):** `bridge/autodev/noite.mjs` conduz o autodev
  item por item, sem confirmações, depois de um "confirmo" falado no começo
  (`modo_noturno`, com o sim em `criarModoNoturnoPelaVoz`, `src/lib/autodev.ts`). Cada
  item vai ao ar com `noturno` (a Fênix observa 3 min e aceita sensível só com a noite
  autorizada, `versao:noite`) e é aprovado sozinho; de manhã, PR em rascunho
  (`pullRequest` com `rascunho`). `TRAVAS_DA_NOITE` (`politica.mjs`) e `nuncaDeNoite`
  (`fenix.config.json`) têm de bater, e nunca mudam de noite. Não começa com a âncora
  no ar. "vou dormir" deixa a voz e os avisos quietos até de manhã.
- **Protocolo Â.N.C.O.R.A. (ADR 0041, RF-74):** `scripts/ancora/ancora.mjs` é o
  pânico, sem dependências e sem importar o projeto: desliga tudo, guarda o que estava
  sem commit em `panico/<data>`, sobe a âncora (o repositório no commit dela ou, se ele
  estiver quebrado, a cópia congelada com `FENIX_VERSAO_FIXA=1`) e confere os
  serviços. Há **uma âncora só**, sem número nem reserva: a pasta `/usr/local/ancora`
  (do root, com o programa dela dentro; configuração em `/usr/local/etc/ancora.conf`).
  Mudar `scripts/ancora/` não muda o instalado; só `sudo ancora --atualizar <commit da
  main>`, que a substitui.
  A voz (`ancora`, `src/lib/ancora.ts`) passa por `fenix` com acao `ancora-*`, que a
  ponte atende sem a Fênix (`bridge/ancora.mjs`). O vigia do iPhone escuta
  `<tópico>-ancora` e só aceita o código de um minuto da palavra-senha.
- **A Fênix renasce no código novo (ADR 0041):** depois de uma troca, aprovação ou
  atualização que muda `fenix/` ou `fenix.config.json`, `fenix/src/renovar.mjs` sobe
  uma Fênix nova e sai; se a nova não ficar de pé, chama o `ultimoRecurso` (a âncora).
  A ponte, no laço de renascimentos, também.
- **Extensões plugáveis (ADR 0033, RF-68):** uma pasta em `extensoes/<id>/`
  (`apolo.extensao.json`, um `interface.js` de arquivo só e os dados) liga, troca ou
  sai no ar, sem recompilar: a ponte lê e serve (`bridge/plugaveis.mjs`, sensível, que
  não executa nada da extensão), e a interface importa o módulo como `blob:` e lhe dá a
  API de `src/lib/plugaveis.ts` (o contrato inteiro). Só ferramentas `livre`; nome
  repetido ou permissão maior não carrega. Cada uma é uma linha na aba SISTEMAS. Não
  confunda com a tomada entre dispositivos (`bridge/extensoes.mjs`, ADR 0022).
- **A.T.L.A.S., o mapa (ADR 0034, RF-69):** `extensoes/atlas/`. Pede o núcleo
  (`apolo.nucleo.ceder()`): o Enxame se apaga e os pontos dele viram o globo; ao
  fechar, voltam. Estilo Enxame cheio e marcador farol (contrastante). Busca no
  OpenStreetMap pelo navegador (Nominatim, um pedido por segundo; Photon de
  reserva). Sem botões: voz (`mapa`), mouse e toque. `terra.bin` vem de
  `node extensoes/atlas/ferramentas/gerar-terra.mjs <land-50m.json>`. De perto, a
  camada de cidade: blocos vetoriais do OpenFreeMap, decodificados num Web Worker
  (`processarBloco`, testado em `test/atlas.test.mjs`) e em cache. A localização
  do Ricardo (`minha_localizacao`, terceira cor de `src/lib/cor.ts`) só sai de
  `apolo.localizacao()`, que confere a fala dele como a câmera; a coordenada nunca vai
  na resposta à voz.
- Escopo atual: **apenas o core e os pontos de extensão**. Módulos de domínio
  (e-mail, agenda, finanças, automação residencial) vêm depois.

## Regras para agentes

1. **Idioma:** documentação, mensagens de commit, comentários novos e a fala do
   assistente em **português do Brasil**. Identificadores de código em inglês.
2. **Core pequeno.** Se uma funcionalidade é de um domínio (e-mail, casa,
   finanças), ela é um **módulo**, não código no core. Na dúvida, módulo.
3. **Segurança primeiro.** Toda ferramenta com efeito no mundo (enviar, apagar,
   pagar, ligar/desligar dispositivo) passa pelo **gate de permissões** e é
   negada por padrão. Nunca enfraqueça o gate para "fazer funcionar".
4. **Segredos nunca no repositório.** Chaves e tokens só em `.env.local`
   (ignorado pelo Git) ou no cofre do sistema. Nunca logue segredos.
5. **Multi-IA de verdade.** Nenhum código fora de `core/providers/` pode
   depender de um provedor específico (Claude, Gemini, Grok...).
6. **Gratuito por padrão** para voz. Hoje a voz é speech-to-speech pelo Gemini
   Live, que tem plano gratuito (ADR 0010); a OpenAI Realtime, paga, é só
   opção. Provedores de voz ficam isolados em `src/lib/voz/` e
   `bridge/realtime.mjs`.
7. **Rodar local hoje, servidor amanhã.** Nada pode assumir `localhost` fixo,
   um único usuário conectado ou o sistema de arquivos do Mac.
8. **Mudanças pequenas e verificáveis.** Rode `npm run lint` e `npm run build`
   antes de considerar uma tarefa concluída.

9. **Cada arquivo na pasta de quem o usa** (pedido do Ricardo, 03/12/2026): `scripts/`
   é só o que a F.Ê.N.I.X. roda para o A.P.O.L.O. (partida e rotinas do
   `fenix.config.json`) e a âncora; `manual/` é o que só o Ricardo roda à mão; `test/`
   são os testes do A.P.O.L.O. Script que ninguém roda é apagado, não guardado. Um
   script da Fênix que importa `bridge/` continua em `scripts/`, nunca em `fenix/`
   (ADR 0025).

## Git

- Toda branch nova parte da `main` atualizada (`git switch main && git pull`),
  nunca de outra branch — para evitar conflitos.
- Nada é commitado direto na `main`: o trabalho entra por pull request,
  revisado pelo Ricardo.
- Nome de branch (ADR 0016): `fase-x.y/<nome-criativo>`. Cada branch nova soma 0.1
  à maior já usada (`git branch -a`): depois de `fase-2.3/...` vem `fase-2.4/...`.
- Ao mudar de fase, recomeça em `fase-x/<nome>`, com x = fase anterior + 1: depois
  de `fase-2.N/...` vêm `fase-3/...` e `fase-3.1/...`. Só o Ricardo muda de fase.
- O nome é criativo e amplo: evoca a entrega inteira, sem amarrar a uma única
  alteração, porque a branch pode receber mais coisas antes do merge. Exemplo:
  `fase-2.3/voz-e-verniz`, e não `fase-2.3/confirmacao-autodev`.

## Mantenha esta documentação viva

Ao concluir uma tarefa, atualize **no mesmo commit**:
- `docs/01-requisitos.md` — status do requisito (`proposto → em andamento → feito`);
- `docs/05-roadmap.md` — marque o item da fase;
- `docs/adr/` — crie uma ADR nova (copie `docs/adr/0000-modelo.md`) para toda
  decisão de arquitetura, biblioteca ou provedor;
- este arquivo — se mudar comando, estrutura de pastas ou regra.
- `README.md` — todo README novo ganha uma linha na tabela "Cada parte com README
  próprio", na seção Documentação.

## Comandos

```bash
npm install          # dependências
npm start            # a F.Ê.N.I.X. sobe ponte (cérebro), interface e H.E.R.M.E.S.
manual/subir-apolo.command # o mesmo, por dois cliques; abre a interface em janela própria do Chrome (perfil ~/.apolo/chrome, autoplay liberado para a música do bom dia)
npm run bridge       # só o cérebro, modo somente leitura
npm run dev          # só a interface (Vite, https://localhost:5173)
npm run lint         # oxlint
npm run build        # checagem de tipos + build
npm run setup        # confere Node, Claude Code e a chave da voz (Gemini ou OpenAI)
npm start -- --autodev  # permite o autodesenvolvimento (ADR 0011)
npm run https        # confia no certificado local e liga o HTTPS do Tailscale (uma vez)
npm run celular      # pareia o iPhone: token, Tailscale e código de pareamento
npm run logs:celular # resume as medições do app (-- 7 para sete dias, --eventos para quedas)
npm run popups       # compila os popups da web para o app do iPhone
npm run rollback     # descarta a alteração em teste e volta à main (com tudo parado)
npm run atualizar    # pede à F.Ê.N.I.X. no ar que volte para a main (se estiver fora) e traga a mais nova; sai com 1 e o motivo se não der
npm run trocar -- 3.4 # pede à F.Ê.N.I.X. no ar que ponha a branch no ar (main, o número da fase ou o nome), com prévia; volta sozinha se quebrar (ADR 0038)
npm run avisar -- "título" "texto"  # a F.Ê.N.I.X. no ar manda o aviso pelo H.E.R.M.E.S. (Mac e iPhone)
npm run hermes       # só o H.E.R.M.E.S., sem a Fênix (a F.Ê.N.I.X. já o sobe)
npm run aurora       # só a A.U.R.O.R.A., sem a Fênix (a F.Ê.N.I.X. já a sobe)
npm run aurora:autorizar # uma vez: autoriza a A.U.R.O.R.A. a ler as playlists do YouTube
npm run aurora:resumo    # mostra o texto do bom dia de hoje
npm run test:autodev # testes da política e do rollback
npm run test:autodev:e2e # ciclo real com Chrome headless mudo (leva minutos, fora do npm test)
npm run test:git     # testes do sub-módulo git (commit e pull request)
npm run test:gateway # testes do canal do app e do H.E.R.M.E.S.
npm run test:fenix   # testes da F.Ê.N.I.X. e do lado dela no A.P.O.L.O. (inclui a troca de branch, fenix/test/trocar.test.mjs)
npm run test:hermes  # testes do H.E.R.M.E.S.
npm run test:aurora  # testes da A.U.R.O.R.A.
npm run test:comandos # testes dos comandos por voz (RF-20)
npm run test:conversa # testes da janela de conversa (ADR 0024)
npm run test:resiliencia # o pacto (ADR 0028): branch que mata a ponte volta à main; a Fênix morta é revivida
npm run test:extensoes # testes das extensões plugáveis (ADR 0033)
npm run test:atlas   # testes do A.T.L.A.S.: blocos vetoriais, terceira cor, pedido da localização (ADR 0034)
npm run test:noite   # testes do modo noturno e do autodev (ADR 0040)
npm run test:ancora  # o pânico inteiro numa pasta temporária, a voz e a ponte da âncora (ADR 0041)
bash scripts/ancora/instalar.command # instala a âncora (sudo) e congela a primeira a partir da main
ancora               # o protocolo Â.N.C.O.R.A. (também --estado, --sair, --testar-atalho; sudo ancora --atualizar main)
npm test             # todos os testes (test/, fenix/test/, hermes/test/, modules/aurora/test/)
```

## Ambiente

- Desenvolvimento: macOS (Intel x64), VS Code, Node.js ≥ 20, Chrome.
- Linguagem: **TypeScript** em core, web e app (`apps/mobile`, React Native + Expo).
- Modelos Whisper locais já existem em `~/.whisper-models/` (sem uso desde a
  voz speech-to-speech, ADR 0009).
- Chaves no `.env.local`: `GEMINI_API_KEY` (voz, padrão) e, opcional,
  `OPENAI_API_KEY`. A ponte lê esse arquivo; nada disso vai ao navegador.
- Testar a voz exige rodar no próprio Mac (`npm start`): a rede dos ambientes
  de agente não alcança o Google nem a OpenAI.
