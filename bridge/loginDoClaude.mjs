/**
 * Quando o agente do Claude não consegue entrar na conta.
 *
 * O agente de tarefas (`bridge/server.mjs`) e o do autodesenvolvimento
 * (`bridge/autodev/agente.mjs`) não usam chave de API: entram com o mesmo login
 * do `claude` neste Mac (ou com `CLAUDE_CODE_OAUTH_TOKEN` no `.env.local`). Se esse
 * login expira ou sai, os dois param juntos, e o que chegava à voz era o texto cru
 * do SDK ("Invalid API key · Please run /login") ou um "processo saiu com código 1".
 * O A.P.O.L.O. não sabia dizer onde tentou entrar, porque quem explicaria era
 * justamente o agente que estava fora. Este arquivo reconhece a falha sem depender
 * dele e devolve a frase pronta, que diz onde é o login e como refazer.
 *
 * Ele não refaz o login: entrar na conta é do Ricardo (navegador, senha). O
 * A.P.O.L.O. só precisa dizer exatamente o que aconteceu e o que fazer.
 */

/** Textos com que o Claude Code e a API recusam a conta. */
const SINAIS = [
  /invalid api key/i,
  /please run \/login/i,
  /oauth token (has )?expired/i,
  /oauth token .*revoked/i,
  /authentication[_ ](error|failed)/i,
  /\b401\b/,
  /not logged in/i,
]

/** A frase para a voz, a tela e o log: onde é o login e como refazer. */
export const TEXTO_DO_LOGIN =
  'O agente do Claude não conseguiu entrar na conta: o login do Claude Code neste Mac ' +
  'expirou ou saiu. É dele que dependem as tarefas e o autodesenvolvimento. Para voltar, ' +
  'abra o Terminal, rode claude e digite /login; ou gere um token com claude setup-token ' +
  'e ponha em CLAUDE_CODE_OAUTH_TOKEN no .env.local. Depois, reinicie com npm start.'

/** O mesmo, curto, para o motivo de parada do autodesenvolvimento ("O agente ..."). */
export const PARADA_DO_LOGIN =
  'não conseguiu entrar na conta do Claude, porque o login do Claude Code neste Mac ' +
  'expirou ou saiu (rode claude e /login no Terminal, ou ponha CLAUDE_CODE_OAUTH_TOKEN no .env.local)'

/**
 * Uma mensagem do SDK, um erro lançado ou um texto: é falha de login?
 * O SDK marca a mensagem do assistente com `error: 'authentication_failed'`; o
 * resultado e as exceções só trazem o texto, por isso os dois caminhos.
 */
export function falhaDeLogin(algo) {
  if (!algo) return false
  if (typeof algo === 'object') {
    if (algo.error === 'authentication_failed' || algo.message?.error === 'authentication_failed') return true
    if (algo.type === 'result' && !algo.is_error && algo.subtype === 'success') return false
    const textos = [algo.result, algo.message, ...(Array.isArray(algo.errors) ? algo.errors : [])]
    return textos.some((t) => typeof t === 'string' && SINAIS.some((s) => s.test(t)))
  }
  return SINAIS.some((s) => s.test(String(algo)))
}
