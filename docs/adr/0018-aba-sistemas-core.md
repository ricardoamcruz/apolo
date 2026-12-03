# ADR 0018 — Aba SISTEMAS, C.O.R.E. e cor de alerta

- **Status:** aceita
- **Data:** 2026-11-06

## Contexto
A aba SISTEMAS ficava sempre na tela e listava cada servidor MCP, herança do
projeto de origem. Só que `apolo`, `apolo_ui`, `apolo_git` e os demais são partes de um
assistente só. Falhas sumiam: a ponte filtrava os servidores com problema, então
nada avisava que algo havia quebrado. E a interface muda de cor, então um vermelho
fixo desapareceria justamente quando ela estivesse vermelha.

## Decisão
1. **C.O.R.E. (Centro Operacional da Rede)** é uma linha só, que reúne tudo o que o
   A.P.O.L.O. usa para rodar: ponte, voz e servidores. Se uma parte falha, ele fica
   degradado e o motivo aparece embaixo. O `core/` da Fase 1 é outro assunto: um é
   como o sistema se apresenta, o outro é como o código se organiza.
2. **O que for plugável tem linha própria,** com tipo (`conector`, `skill`,
   `extensao`, `api`), em `src/lib/sistemas.ts`. Hoje só o canal do celular está
   nesse grupo, como H.E.R.M.E.S. (ver "Nomes dos sistemas").
3. **A ponte envia o estado de todos os servidores,** inclusive dos que falharam.
4. **A aba só aparece quando pedida:** tecla D, com a janela de voz, ou voz, pela
   ferramenta `diagnostico`, que devolve o estado para o modelo narrar. A verdade
   vem do código; o modelo só fala.
5. **A cor de alerta é calculada** por `contrastante()`: o matiz oposto ao da
   interface, clareado até ser legível sobre o fundo escuro. Cor quase cinza não tem
   oposto e cai no âmbar. Nenhuma cor de alerta é fixa no CSS.
6. **Popups minimizam ao entrar em espera,** em quadradinhos à direita. Eles não
   voltam sozinhos ao acordar e sobrevivem à limpeza automática de cada tarefa; só
   saem se forem abertos ou fechados de vez. Minimizado não fica montado: vídeo
   para, e um artigo volta ao topo.
7. **Ponte e chat ficam ocultos até serem pedidos** por voz ("exibir ponte", "exibir
   chat", "exibir ponte e chat", "habilitar modo detalhado"). A escolha fica em
   `~/.apolo/preferencias.json`, na ponte, até existir a memória da Fase 1. A ponte
   oculta volta sozinha enquanto houver proposta ou teste em aberto, porque
   esconder o botão Confirmar recriaria o bug do "confirmo".

## Consequências
Todo módulo novo precisa declarar como aparece na aba (RF-56). A janela de
diagnóstico (D) segue com suas cores próprias de erro; só a aba usa `--alerta`.
Um servidor externo sem autorização degrada o C.O.R.E. até ser reclassificado como
plugável, o que é preferível a esconder uma falha.

## Nomes dos sistemas (revisão de 08/11/2026)
O A.P.O.L.O. foi pensado a partir de GAIA, de *Horizon Zero Dawn*: uma inteligência
central com subfunções que têm nome próprio. Cada sistema plugável ganha um nome
assim, escolhido por estes critérios, nesta ordem: criativo, fácil de falar, ligado
ao tema do módulo e interessante. Pode vir da mitologia, da ciência ou da cultura
pop, e aparece com pontos, como C.O.R.E.

- **H.E.R.M.E.S.** é o canal do celular (gateway, ADR 0019). Hermes é o mensageiro
  dos deuses, que leva recados entre mundos, e irmão de Apolo, a quem deu a lira.
  Na aba, a sigla se lê Hub de Enlace Remoto Móvel, Escuta e Sincronia.
- **F.Ê.N.I.X.** é a guardiã que sobe, vigia e faz o A.P.O.L.O. renascer depois
  de uma queda ou de uma versão quebrada (ADR 0025). A fênix renasce das próprias
  cinzas; a sigla se lê Fiadora da Estabilidade, do Nascimento, da Integridade e
  da eXecução. HERMES chegou a ser cogitado para ela, mas já era o canal do
  celular, e misturar os dois papéis juntaria o que a ADR 0025 separa.

Servidores do Claude Code que não servem ao A.P.O.L.O. ficam de fora por
`APOLO_MCP_IGNORAR`, no `.env.local`, sem que o repositório precise citá-los.
