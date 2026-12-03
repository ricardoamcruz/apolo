/**
 * Detalhar uma notícia do bom dia em segundos (docs/adr/0043). Antes, sem isto, a voz
 * chamava o agente de tarefas, que levava minutos. O Google Notícias só dá o título e
 * um link que exige JavaScript; o RSS do Bing Notícias, público e sem chave, dá um
 * resumo e o link direto da matéria. Medido em 03/12/2026: ~2 s o feed, 1 a 2,5 s a
 * matéria.
 */
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
export const limparHtml = (t = '') =>
  t
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, e) => ENTIDADES[e])
    .replace(/\s+/g, ' ')
    .trim()

const feedDoBing = (busca) =>
  `https://www.bing.com/news/search?${new URLSearchParams({ q: busca, format: 'rss', setlang: 'pt-BR', cc: 'BR' })}`

/** Os itens do RSS do Bing: título, resumo e o link real (o do Bing é um redirecionamento com `url=`). */
export function lerFeedDoBing(xml) {
  const itens = []
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const titulo = limparHtml(/<title>([\s\S]*?)<\/title>/.exec(item)?.[1])
    const resumo = limparHtml(/<description>([\s\S]*?)<\/description>/.exec(item)?.[1])
    const bruto = limparHtml(/<link>([\s\S]*?)<\/link>/.exec(item)?.[1])
    let link = bruto
    try {
      link = new URL(bruto).searchParams.get('url') ?? bruto
    } catch {
      continue
    }
    if (titulo && /^https:\/\//.test(link)) itens.push({ titulo, resumo, link })
  }
  return itens
}

const palavras = (t) =>
  new Set(
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 3),
  )

/** Quanto dois títulos se parecem, de 0 a 1: a mesma notícia em outro site também serve. */
export function parecenca(a, b) {
  const x = palavras(a)
  const y = palavras(b)
  if (!x.size || !y.size) return 0
  let comuns = 0
  for (const w of x) if (y.has(w)) comuns++
  return comuns / Math.min(x.size, y.size)
}

/** Os parágrafos de texto corrido de uma página, sem menus nem rodapés. */
export function textoDaMateria(html, limite = 2500) {
  let texto = ''
  for (const [, p] of html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)) {
    const limpo = limparHtml(p)
    // Menos que isso é legenda, crédito ou botão.
    if (limpo.length < 80) continue
    if (texto.length + limpo.length > limite) break
    texto += `${limpo}\n`
  }
  return texto.trim()
}

const IP_PRIVADO = [
  /^0\./, /^10\./, /^127\./, /^169\.254\./, /^172\.(1[6-9]|2\d|3[01])\./, /^192\.168\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
  /^::1$/, /^f[cd]/i, /^fe80:/i, /^::ffff:(10|127|192\.168|172\.(1[6-9]|2\d|3[01]))\./i,
]

/** Só páginas públicas por HTTPS: um link no feed nunca leva a A.U.R.O.R.A. à rede de casa. */
export async function enderecoPublico(link, resolver = lookup) {
  let url
  try {
    url = new URL(link)
  } catch {
    return false
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (/^localhost$|\.local$|\.internal$/i.test(host) || isIP(host)) return false
  try {
    const enderecos = await resolver(host, { all: true })
    return enderecos.length > 0 && enderecos.every(({ address }) => !IP_PRIVADO.some((re) => re.test(address)))
  } catch {
    return false
  }
}

/**
 * A notícia pedida, em segundos: { ok, titulo, fonte, resumo, texto } ou { ok: false,
 * mensagem }. Sem a matéria, o resumo do feed já basta para a voz contar.
 */
export async function detalharNoticia(titulo, { fetcher = fetch, resolver = lookup, prazoMs = 6000 } = {}) {
  const pedido = String(titulo ?? '').trim().slice(0, 300)
  if (!pedido) return { ok: false, mensagem: 'Diga qual notícia: o título ou parte dele.' }
  let itens
  try {
    const r = await fetcher(feedDoBing(pedido), { signal: AbortSignal.timeout(prazoMs) })
    if (!r.ok) return { ok: false, mensagem: `a busca de notícias respondeu ${r.status}` }
    itens = lerFeedDoBing(await r.text())
  } catch (err) {
    return { ok: false, mensagem: `a busca de notícias não respondeu: ${err.message}` }
  }
  const melhor = itens
    .map((item) => ({ ...item, nota: parecenca(pedido, item.titulo) }))
    .sort((a, b) => b.nota - a.nota)[0]
  if (!melhor || melhor.nota < 0.3) return { ok: false, mensagem: 'Não achei essa notícia em nenhum site agora.' }
  const fonte = new URL(melhor.link).hostname.replace(/^www\./, '')
  let texto = ''
  try {
    const r = await buscarPublico(melhor.link, { fetcher, resolver, prazoMs })
    if (r?.ok) texto = textoDaMateria((await r.text()).slice(0, 2_000_000))
  } catch {
    /* fica o resumo */
  }
  return { ok: true, titulo: melhor.titulo, fonte, resumo: melhor.resumo, texto }
}

/** Segue até 3 redirecionamentos, conferindo cada destino: nenhum salto leva à rede de casa. */
async function buscarPublico(link, { fetcher, resolver, prazoMs }) {
  const sinal = AbortSignal.timeout(prazoMs)
  let atual = link
  for (let salto = 0; salto <= 3; salto++) {
    if (!(await enderecoPublico(atual, resolver))) return null
    const r = await fetcher(atual, {
      redirect: 'manual',
      headers: { 'user-agent': 'Mozilla/5.0 (Macintosh) AURORA', accept: 'text/html' },
      signal: sinal,
    })
    const destino = r.status >= 300 && r.status < 400 ? r.headers.get('location') : null
    if (!destino) return r
    atual = new URL(destino, atual).href
  }
  return null
}
