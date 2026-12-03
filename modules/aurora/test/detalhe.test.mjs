/** Detalhar uma notícia em segundos, sem o agente de tarefas (docs/adr/0043). */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { detalharNoticia, enderecoPublico, lerFeedDoBing, parecenca, textoDaMateria } from '../src/detalhe.mjs'

const FEED = `<rss><channel>
<item><title>Copom mant&#233;m Selic em 13,75% ao ano</title>
<link>https://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;aid=&amp;url=https%3a%2f%2fnoticias.exemplo.com.br%2fcopom&amp;c=1</link>
<description>O Comit&#234; decidiu manter a taxa.</description></item>
<item><title>Outra coisa sem relação</title><link>https://www.bing.com/x?url=https%3a%2f%2fa.com%2fb</link><description>x</description></item>
<item><title>Link inseguro</title><link>http://inseguro.com/a</link><description>y</description></item>
</channel></rss>`

const PARAGRAFO = 'O Comitê de Política Monetária decidiu nesta quarta-feira manter a taxa básica de juros, citando a incerteza.'
const publico = async () => [{ address: '93.184.216.34' }]

test('o feed do Bing: título limpo, resumo e o link real, só https', () => {
  const itens = lerFeedDoBing(FEED)
  assert.equal(itens.length, 2)
  assert.deepEqual(itens[0], {
    titulo: 'Copom mantém Selic em 13,75% ao ano',
    resumo: 'O Comitê decidiu manter a taxa.',
    link: 'https://noticias.exemplo.com.br/copom',
  })
})

test('a mesma notícia em outro site também serve; outra notícia, não', () => {
  assert.ok(parecenca('Copom mantém a Selic em 13,75%', 'Copom mantém Selic em 13,75% ao ano') > 0.6)
  assert.ok(parecenca('Copom mantém a Selic', 'Flamengo vence o clássico') < 0.3)
})

test('a matéria: só o texto corrido, sem menus, legendas nem scripts, com teto', () => {
  const html = `<nav><p>Menu</p></nav><script>var p = "<p>falso</p>"</script><p>${PARAGRAFO}</p><p>Foto: Agência</p><p>${PARAGRAFO}</p>`
  assert.equal(textoDaMateria(html), `${PARAGRAFO}\n${PARAGRAFO}`)
  assert.ok(textoDaMateria(`<p>${PARAGRAFO}</p>`.repeat(100)).length <= 2500)
})

test('nunca busca a rede de casa: localhost, IP, http, porta e DNS privado são recusados', async () => {
  assert.equal(await enderecoPublico('https://exemplo.com/a', publico), true)
  for (const link of ['http://exemplo.com', 'https://localhost/a', 'https://127.0.0.1/a', 'https://[::1]/a', 'https://exemplo.com:8790/a', 'https://u:s@exemplo.com/', 'https://nas.local/a']) {
    assert.equal(await enderecoPublico(link, publico), false, link)
  }
  for (const ip of ['10.0.0.2', '192.168.1.10', '172.20.0.1', '169.254.169.254', '100.100.1.1', 'fd00::1']) {
    assert.equal(await enderecoPublico('https://rebind.exemplo.com/', async () => [{ address: ip }]), false, ip)
  }
})

const resposta = (corpo, { status = 200, location } = {}) =>
  new Response(corpo, { status, headers: location ? { location } : {} })

test('o caminho inteiro: acha no feed, lê a matéria e segue redirecionamento público', async () => {
  const pedidos = []
  const fetcher = async (url) => {
    pedidos.push(String(url))
    if (String(url).startsWith('https://www.bing.com/news/search')) return resposta(FEED)
    if (url === 'https://noticias.exemplo.com.br/copom') return resposta('', { status: 301, location: '/copom/' })
    return resposta(`<p>${PARAGRAFO}</p>`)
  }
  const r = await detalharNoticia('Copom mantém Selic', { fetcher, resolver: publico })
  assert.equal(r.ok, true)
  assert.equal(r.fonte, 'noticias.exemplo.com.br')
  assert.equal(r.texto, PARAGRAFO)
  assert.equal(pedidos.at(-1), 'https://noticias.exemplo.com.br/copom/')
})

test('um redirecionamento para a rede de casa fica só com o resumo', async () => {
  const fetcher = async (url) =>
    String(url).includes('bing.com') ? resposta(FEED) : resposta('', { status: 302, location: 'https://interno.exemplo/' })
  const resolver = async (host) => [{ address: host === 'interno.exemplo' ? '192.168.0.5' : '93.184.216.34' }]
  const r = await detalharNoticia('Copom mantém Selic', { fetcher, resolver })
  assert.equal(r.ok, true)
  assert.equal(r.texto, '')
  assert.equal(r.resumo, 'O Comitê decidiu manter a taxa.')
})

test('sem notícia parecida, sem título ou sem rede: diz o motivo, nunca lança', async () => {
  const fetcher = async () => resposta(FEED)
  assert.equal((await detalharNoticia('Flamengo vence o clássico', { fetcher, resolver: publico })).ok, false)
  assert.equal((await detalharNoticia('', { fetcher, resolver: publico })).ok, false)
  const caiu = await detalharNoticia('Copom', { fetcher: async () => { throw new Error('sem rede') }, resolver: publico })
  assert.match(caiu.mensagem, /não respondeu/)
})
