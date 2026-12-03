# ADR 0043 — A notícia em detalhe, em segundos

- **Status:** aceita
- **Data:** 2026-12-03

## Contexto

No bom dia, o Ricardo pediu para detalhar uma notícia, e a voz chamou
`executar_tarefa`, o agente completo, que levou quase 2 minutos (log de 03/12/2026).
As instruções da voz mandavam "notícias" por esse caminho, e o bom dia só entrega
títulos. O link do Google Notícias abre uma página que exige JavaScript, não a matéria.

Opções medidas neste Mac em 03/12/2026:

- **Busca do Google embutida no Gemini Live** (`googleSearch`): derruba a sessão de voz
  com "You exceeded your current quota". Fora do plano gratuito.
- **Busca do Google na API REST do Gemini**: 429 nos modelos disponíveis. Fora do plano
  gratuito.
- **API DOC do GDELT** (pública): estourou 10 s nas três tentativas.
- **Decodificar o link do Google Notícias** por um endpoint interno não documentado:
  descartado.
- **RSS do Bing Notícias** (público, sem chave): ~2 s o feed, com resumo e o link
  direto; 1 a 2,5 s a matéria.

## Decisão

- A A.U.R.O.R.A. ganha `POST /noticias/detalhe` (`modules/aurora/src/detalhe.mjs`):
  procura a manchete no RSS do Bing, escolhe o item mais parecido (a mesma notícia em
  outro site também serve) e lê até 2.500 caracteres de texto corrido da matéria. Sem
  a matéria, fica o resumo do feed.
- A busca só alcança páginas públicas por HTTPS: sem `localhost`, IP literal, porta,
  credencial na URL ou DNS para rede privada, conferido a cada redirecionamento (até 3).
- A ferramenta `noticias` ganha a ação `detalhar` (com `titulo`), e as instruções da
  voz e do bom dia dizem para usá-la, nunca `executar_tarefa`. Se a notícia não for
  achada, a voz diz isso e só oferece a busca lenta se ele pedir.

## Consequências

- Medido com manchetes reais do dia: 5 de 6 detalhadas em 0,6 a 1,2 s; a sexta
  respondeu "não achei" em 0,3 s.
- O bom dia continua no Google Notícias; o Bing só entra para o detalhe. Se o Bing
  mudar o formato do RSS, o detalhe falha com um motivo claro e o bom dia não é
  afetado.
