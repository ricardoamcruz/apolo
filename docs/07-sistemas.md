# 07 — Mapa dos sistemas

O que cada parte do A.P.O.L.O. faz, onde está o código e as regras que não podem ser
quebradas, com a ADR de cada decisão. Leia a seção da área antes de mexer nela; o
`AGENTS.md` traz só o que vale para qualquer tarefa.

## Voz e conversa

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

- **Em Espera (ADR 0017):** é a fase `dormant`, por Esc, ociosidade ou voz
  (`dormir`: "em espera", "já volto", "boa noite" de despedida). Nela, só o nome
  ou Espaço acordam: `src/lib/chamada.ts` usa a Web Speech API, com o microfone do
  modelo fechado. `ignorar_fala` é como ele fica calado quando a fala não é para ele.
  O visual de espera (círculo compacto e agrupado, popups na bandeja) é só para a
  espera **pedida** (`dormir` ou Esc, `esperaPedida` no store); a automática, por
  silêncio, fecha o microfone e deixa a tela igual. Componentes visuais leem a fase
  por `faseNaTela()` (`src/store.ts`), não por `phase`. Com os popups do bom dia na
  tela, a conversa fica aberta por até 3 minutos.

- **A voz que volta (ADR 0035, RF-71):** a interface religa a voz sempre, e percebe a
  sessão surda (`src/lib/voz/surdez.ts`): outra conexão, modelos de
  `APOLO_GEMINI_RESERVAS` e, por fim, a transcrição do navegador indo como texto
  (`transcrever`, em `chamada.ts`). Uma janela tem a voz por vez
  (`bridge/donaDaVoz.mjs`). O retrato é `bridge/relatoDaVoz.mjs`, que lê o **começo** dos
  textos de `logVoz`/`registrarVoz`: mudou um texto, confira lá. A Fênix recarrega a
  página, reabre a janela ou avisa (`fenix/src/voz.mjs`); com `APOLO_SEM_JANELA=1` ela
  não abre a janela nem estranha a falta dela. Problema de voz vai em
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

- **Voz própria:** pendente; o usuário quer usar o "Voice Studio" (ferramenta a
  confirmar). ADR nova quando definida.

## Interface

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

- **Cores e HTTPS (ADR 0021):** a cor por atividade vem de `src/lib/estados.ts`, para
  web e app (ouvindo verde, processando amarelo, script lilás, código vermelho, pausa
  azul claro); não escreva cor de estado à mão. Toda conexão é HTTPS: a página fica em
  `https://localhost:5173`, a ponte só aceita origem `https`, e `npm run https` confia
  no certificado de `~/.apolo/tls`.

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

- **Extensão entre dispositivos (ADR 0022):** `bridge/extensoes.mjs` é só a tomada;
  nenhuma extensão está registrada. O que vier por ela passa pelo gate.

## Serviços: F.Ê.N.I.X., H.E.R.M.E.S. e avisos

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

- **A Fênix renasce no código novo (ADR 0041):** depois de uma troca, aprovação ou
  atualização que muda `fenix/` ou `fenix.config.json`, `fenix/src/renovar.mjs` sobe
  uma Fênix nova e sai; se a nova não ficar de pé, chama o `ultimoRecurso` (a âncora).
  A ponte, no laço de renascimentos, também.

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

## Celular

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

## Módulos e extensões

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
  `destacar` desenha o contorno de uma região (Nominatim, `polygon_geojson`) ou um raio
  (`raio_km`) com o traço de pontos (`criarTraco`). Cidade marcada enquadra a ~130 km, já
  com as ruas; os pontos do globo somem com o zoom (`GLOBO_CHEIO_KM` → `GLOBO_SOME_KM`)
  e as ruas chegam abaixo de `CIDADE_SOME_KM`: mexeu nisso, confira com fotos.

## Autonomia: Git, autodesenvolvimento, versões e pânico

- **Sub-módulo git (ADR 0014):** `bridge/git.mjs` dá ao A.P.O.L.O. as ferramentas
  `git_*` sobre o próprio repositório — ler o estado e o histórico (`git_log`, que é
  o "git log" pedido por voz: não há terminal livre), commitar numa branch e
  abrir pull request para a `main`. Commitar e propor merge exigem
  `npm start -- --writes`; merge, push na `main` e `--force` não existem.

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
  `pull_request` vale para a branch que está no ar, venha o trabalho do autodev ou não
  ("abre o PR desta branch"): envia e abre o PR para a `main`, ou atualiza o que já
  existe, com o título tirado do nome da branch; com uma alteração em teste, pede para
  aprovar ou reverter antes. Pedido de commit ou PR nunca vai por `executar_tarefa`.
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

- **Modo noturno (ADR 0040, RF-73):** `bridge/autodev/noite.mjs` conduz o autodev
  item por item, sem confirmações, depois de um "confirmo" falado no começo
  (`modo_noturno`, com o sim em `criarModoNoturnoPelaVoz`, `src/lib/autodev.ts`). Cada
  item vai ao ar com `noturno` (a Fênix observa 3 min e aceita sensível só com a noite
  autorizada, `versao:noite`) e é aprovado sozinho; de manhã, PR em rascunho
  (`pullRequest` com `rascunho`). `TRAVAS_DA_NOITE` (`politica.mjs`) e `nuncaDeNoite`
  (`fenix.config.json`) têm de bater, e nunca mudam de noite. Não começa com a âncora
  no ar. "vou dormir" deixa a voz e os avisos quietos até de manhã. Um item pode ser
  uma etapa ou fase inteira ("fase 4.0", `itensDoGrupo`), e o texto de abertura da
  etapa vai no pedido de cada item; `sem_limite`, só se ele pedir, tira o teto de
  voltas e dá ao item a noite até a hora de parar (ADR 0045).

- **Login do Claude (ADR 0044):** o agente de tarefas e o do autodesenvolvimento
  entram com o login do `claude` neste Mac (ou `CLAUDE_CODE_OAUTH_TOKEN` no
  `.env.local`). Falha de login é reconhecida por `bridge/loginDoClaude.mjs` e vira a
  frase de `TEXTO_DO_LOGIN`, nunca o texto cru do SDK; o A.P.O.L.O. nunca refaz o
  login. O autodev não tem orçamento em dólares: os limites são as voltas
  (`APOLO_AUTODEV_TURNOS`, 0 é sem limite) e o prazo.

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
