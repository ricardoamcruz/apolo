# A.P.O.L.O. — guia para agentes de IA

> **A**ssistente **P**reditivo **O**peracional **L**ogístico e **O**timizado.
> Assistente pessoal do Ricardo, inspirado na I.A. de *Horizon Zero Dawn*:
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
| `docs/04-base-herdada.md` | Antes de alterar código herdado (`bridge/`, `src/`) |
| `docs/05-roadmap.md` | Para saber em que fase estamos e o que vem depois |
| `docs/06-ambiente-mobile.md` | Antes de mexer em `apps/mobile` ou no ambiente Xcode/Android |
| `docs/07-sistemas.md` | Antes de mexer em qualquer sistema: voz, interface, Fênix, H.E.R.M.E.S., celular, A.U.R.O.R.A., A.T.L.A.S., autodesenvolvimento, âncora |
| `docs/adr/` | Decisões tomadas (ADRs). Não contrarie uma ADR aceita sem criar outra |

## Estado atual

- **Fase 0 — Fundação: concluída** (02/11/2026), exceto o Android, adiado.
  Próxima: **Fase 1 — Core**. Ver `docs/05-roadmap.md`.
- **Fase 2 encerrada (17/11/2026, decisão do Ricardo):** a última branch dela foi
  `fase-2.10/lapidacao`. A Fase 3 começou com `fase-3.1/terra-a-vista` (a pedido
  dele, já em 3.1); a última é `fase-3.8/pulso-firme`. **A Fase 4 começa em
  `fase-4.0/<nome-criativo>`** (decisão do Ricardo, 03/12/2026, ADR 0045): o backlog
  dela é a Etapa 8 do roadmap, o que a 3.7 deixou, feito pelo modo noturno.
- **Pendências em etapas:** o que está aberto fica em "Pendências em etapas", no
  topo de `docs/05-roadmap.md` (08/11/2026): validar, Horizon, contexto e
  comunicação, o que está bloqueado e a Fase 1. Comece por lá.
- **Próxima versão:** 6 pontos do backlog têm prioridade sobre a ordem das fases
  (seção "Próxima versão" de `docs/05-roadmap.md`, RF-15 a RF-20). O primeiro,
  limpar a tela por voz (RF-16), está feito desde 03/11/2026.
- Cada sistema (voz, interface, F.Ê.N.I.X., H.E.R.M.E.S., celular, A.U.R.O.R.A.,
  A.T.L.A.S., autodesenvolvimento, âncora) tem as suas regras em
  `docs/07-sistemas.md`. **Leia a seção da área antes de alterá-la.**
- O código ainda é o do projeto de origem (`bridge/`, `src/`), já renomeado para
  A.P.O.L.O. e em pt-BR; o core (`core/`) ainda não existe. Variáveis de ambiente
  seguem `APOLO_*`. Escopo atual: **apenas o core e os pontos de extensão**; módulos de
  domínio (e-mail, agenda, finanças, casa) vêm depois.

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
- `docs/07-sistemas.md` — a seção do sistema que mudou (código, regra, ADR);
- este arquivo — se mudar comando, estrutura de pastas ou regra.
- `README.md` — todo README novo ganha uma linha na tabela "Cada parte com README
  próprio", na seção Documentação.

## Comandos

```bash
npm install          # dependências
npm start            # a F.Ê.N.I.X. sobe ponte (cérebro), interface e H.E.R.M.E.S.
manual/subir-apolo.command # o mesmo, por dois cliques; abre a interface em janela própria do Chrome (perfil ~/.apolo/chrome, autoplay liberado para a música do bom dia)
APOLO_SEM_JANELA=1 npm start -- --writes --autodev # só os serviços: nem o atalho nem a Fênix abrem o Chrome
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
