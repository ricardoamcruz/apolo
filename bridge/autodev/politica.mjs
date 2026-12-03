/**
 * Política de segurança do autodesenvolvimento — ver docs/adr/0011.
 *
 * Três regras, nesta ordem de força:
 *
 *   1. PROIBIDOS: o agente nunca toca, e uma alteração que os contenha é
 *      descartada. São os segredos e o próprio Git.
 *   2. SENSIVEIS: o que sustenta a segurança do sistema — o gate, o supervisor,
 *      as dependências, as regras dos agentes. O agente pode propor a mudança,
 *      mas ela para na branch: nem roda nem entra sozinha, só por revisão humana.
 *      Sem isso, a diretiva de rollback poderia ser desligada por quem ela vigia.
 *   3. O resto vale na hora, desde que passe nas checagens e sobreviva ao
 *      período de observação do supervisor.
 *
 * Quem aplica estas regras de verdade é a comparação do resultado final (o
 * commit), feita pela ponte e de novo pelo supervisor. As barreiras durante o
 * trabalho do agente só evitam tentativa desperdiçada: o que vale é o que ficou.
 */

import { realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'

/**
 * A versão segura: nunca recebe commit direto, só pull request, e é para onde a
 * Fênix atualiza. O trabalho parte da versão no ar, que pode ser ela ou uma
 * branch de fase (docs/adr/0031).
 */
export const BASE = 'main'

/** Fora do repositório de propósito: o Vite, o tsc e o oxlint varrem a raiz. */
export const PASTA_AUTODEV =
  process.env.APOLO_AUTODEV_PASTA?.trim() || join(homedir(), '.apolo', 'autodev')

export const PROIBIDOS = [
  /(^|\/)\.env(\.[^/]*)?$/,
  /(^|\/)\.git(\/|$)/,
  /\.(pem|key|p12|mobileprovision)$/i,
]
/** O modelo de variáveis não tem segredo nenhum e precisa acompanhar o código. */
const LIBERADOS = new Set(['.env.example'])

/**
 * A F.Ê.N.I.X. confere a mesma lista (fenix.config.json, "protecao"), porque é ela
 * quem coloca a alteração no ar; test/fenix.test.mjs cobra que as duas batam.
 */
export const SENSIVEIS = [
  // A F.Ê.N.I.X., quem a configura e o que ela roda na partida e nas rotinas.
  /^scripts\//,
  // Os testes guardam as travas, e os atalhos manuais sobem tudo.
  /^test\//,
  /^manual\//,
  /^bridge\/autodev\//,
  /^fenix\//,
  /^fenix\.config\.json$/,
  /^bridge\/fenix\.mjs$/,
  // Revive a Fênix: sobe processos soltos com o ambiente do terminal (docs/adr/0028).
  /^bridge\/renascer\.mjs$/,
  // Chama a âncora, que desliga tudo (docs/adr/0041).
  /^bridge\/ancora\.mjs$/,
  // O gate, a proteção SSRF e o saneamento do HTML.
  /^bridge\/gate\.mjs$/,
  // O celular: quem muda isto decide quem fala com o agente de fora.
  /^hermes\//,
  /^bridge\/hermes\.mjs$/,
  // Módulos de domínio: leem a agenda e as contas do Ricardo (docs/03-modulos.md).
  /^modules\//,
  // A criptografia da conexão e a tomada entre dispositivos.
  /^bridge\/tls\.mjs$/,
  /^bridge\/extensoes\.mjs$/,
  // Decide o que a página carrega das extensões plugáveis (docs/adr/0033).
  /^bridge\/plugaveis\.mjs$/,
  // Roda antes de todo o resto e decide a configuração que o gate lê.
  /^bridge\/env\.mjs$/,
  // Commita e envia código do próprio projeto: quem pode mexer nele pode
  // mudar o que vai para a main.
  /^bridge\/git\.mjs$/,
  /^bridge\/net\.mjs$/,
  /^bridge\/page\.mjs$/,
  /^bridge\/chrome\.mjs$/,
  /^src\/ui\/sanitise\.ts$/,
  /^src\/lib\/autodev\.ts$/,
  // O sim falado que põe uma branch de fase no ar (docs/adr/0038).
  /^src\/lib\/trocaDeVersao\.ts$/,
  // O sim falado que aciona a âncora (docs/adr/0041).
  /^src\/lib\/ancora\.ts$/,
  // CSP e o que roda como código de configuração, fora do navegador.
  /^index\.html$/,
  /^vite\.config\.ts$/,
  /^vite\.popups\.config\.ts$/,
  /^\.oxlintrc\.json$/,
  // Dependências: `npm install` roda scripts de terceiros nesta máquina.
  /^package(-lock)?\.json$/,
  // Automações. As regras dos agentes (AGENTS.md) ficam de fora: são texto, não
  // executam no teste, e a regra de documentação viva manda alterá-las.
  /^\.github\//,
  /^\.claude\//,
  /^\.gitignore$/,
]

/**
 * O que nem o modo noturno muda, mesmo com os sensíveis liberados (docs/adr/0040):
 * uma noite não pode afrouxar as próprias travas. A F.Ê.N.I.X. confere a mesma lista
 * ("nuncaDeNoite" no fenix.config.json), e test/fenix.test.mjs cobra que batam.
 */
export const TRAVAS_DA_NOITE = [
  /^bridge\/gate\.mjs$/,
  /^bridge\/autodev\/politica\.mjs$/,
  /^bridge\/autodev\/noite\.mjs$/,
  /^fenix\.config\.json$/,
  /^src\/lib\/autodev\.ts$/,
  /^src\/lib\/trocaDeVersao\.ts$/,
  /^src\/lib\/ancora\.ts$/,
  /^scripts\/ancora\//,
  /^docs\/adr\/0040-/,
  /^docs\/adr\/0041-/,
]

/** Os arquivos que uma alteração da noite não pode tocar. */
export const travasTocadas = (arquivos) => arquivos.filter((f) => TRAVAS_DA_NOITE.some((re) => re.test(f)))

const proibido = (rel) => !LIBERADOS.has(rel) && PROIBIDOS.some((re) => re.test(rel))

/** Separa os arquivos alterados pelo que eles exigem. */
export function classificar(arquivos) {
  return {
    proibidos: arquivos.filter(proibido),
    sensiveis: arquivos.filter((f) => !proibido(f) && SENSIVEIS.some((re) => re.test(f))),
  }
}

/**
 * bridge/server.mjs entra em teste sem revisão, então precisa continuar passando
 * pelo gate. É uma conferência contra engano, não contra má-fé: quem quiser burlar
 * um texto consegue. Por isso a confirmação do Ricardo e a revisão no pull request
 * continuam sendo a defesa de verdade (ADR 0015).
 */
const USO_DO_GATE = [
  /from '\.\/gate\.mjs'/,
  /canUseTool: podeUsarFerramenta,/,
  /permissionMode: 'default',/,
  /if \(!originAllowed\(origin\)\)/,
]

export const gateIntacto = (codigo) => USO_DO_GATE.every((re) => re.test(codigo))

/** Resolve os links do trecho que já existe; um arquivo novo ainda não existe. */
function realDe(caminho) {
  try {
    return realpathSync(caminho)
  } catch {
    const pai = dirname(caminho)
    return pai === caminho ? caminho : join(realDe(pai), relative(pai, caminho))
  }
}

/** Se uma ferramenta de arquivo pode escrever neste caminho. */
export function escritaPermitida(raiz, caminho) {
  if (typeof caminho !== 'string' || !caminho) return false
  const base = realDe(raiz)
  const alvo = realDe(resolve(raiz, caminho))
  const rel = relative(base, alvo)
  if (!rel || rel.startsWith('..') || isAbsolute(rel)) return false
  if (rel === 'node_modules' || rel.startsWith('node_modules/')) return false
  return !proibido(rel)
}

/**
 * Se uma ferramenta de arquivo pode ler este caminho. O sandbox só cobre o Bash:
 * sem isto, Read, Grep e Glob alcançariam o .env.local e as chaves da máquina.
 * Fora da cópia, só as dependências, para consultar os tipos.
 */
export function leituraPermitida(raiz, repo, caminho) {
  if (caminho === undefined || caminho === null || caminho === '') return true
  if (typeof caminho !== 'string') return false
  const alvo = realDe(resolve(raiz, caminho))
  const dentro = (base) => {
    const rel = relative(realDe(base), alvo)
    return !rel.startsWith('..') && !isAbsolute(rel)
  }
  if (dentro(join(repo, 'node_modules'))) return true
  return dentro(raiz) && !proibido(relative(realDe(raiz), alvo))
}

/** Sem encadeamento, redirecionamento nem substituição: um comando por vez. */
const SHELL_ESPECIAL = /[;&|`$<>\n\\]/
const COMANDOS = [
  /^npm run (lint|build)$/,
  // Os testes também (docs/adr/0038): o agente que não confere o que fez gasta a
  // conferência do A.P.O.L.O. descobrindo o erro. Rodam no mesmo sandbox, escrevendo
  // só na cópia. O ciclo de ponta a ponta abre o Chrome e fica de fora.
  /^npm test$/,
  /^npm run test:(?!autodev:e2e$)[a-z]+(:[a-z]+)?$/,
  /^node --test(?!.*\.\.)( [\w./-]+)+$/,
  /^npx (tsc|oxlint)( |$)/,
  /^git (status|diff|log|show)( |$)/,
  /^(ls|pwd|wc|head|tail|cat|grep|rg|find)( |$)/,
]
const OPCAO_PERIGOSA = /(^| )(-exec|-execdir|-ok|-delete|-fprint\S*|--output\S*)( |=|$)/

/** Só o que serve para ler o projeto e conferir o próprio trabalho. */
export function comandoPermitido(comando) {
  if (typeof comando !== 'string') return false
  const c = comando.trim()
  if (!c || SHELL_ESPECIAL.test(c) || OPCAO_PERIGOSA.test(c)) return false
  return COMANDOS.some((re) => re.test(c))
}

/** O que nenhum comando do agente lê, mesmo dentro do sandbox. */
export const leiturasNegadas = (repo) => [
  join(repo, '.env.local'),
  ...['.ssh', '.aws', '.gnupg', '.config', '.claude', '.claude.json', '.npmrc', '.netrc'].map(
    (nome) => join(homedir(), nome),
  ),
]
