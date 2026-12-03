/** Testes da diretiva de rollback e da política: `npm run test:autodev`. */

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  classificar,
  comandoPermitido,
  escritaPermitida,
  gateIntacto,
  leituraPermitida,
} from '../bridge/autodev/politica.mjs'
import { branchValida, lerEntrega, nomeLivre, pedidoVago } from '../bridge/autodev/entrega.mjs'
import { criarAutodev, resultadoVencido, textoDaRevisao, textoDoEstado } from '../bridge/autodev/index.mjs'
import { historicoDeBranches, proximaFase } from '../bridge/branches.mjs'
import { foraDeHora, ouviuConfirmacao, pareceConfirmacao, registrarFala } from '../src/lib/autodev.ts'

const naBranch = (r) => r.git('rev-parse', '--abbrev-ref', 'HEAD')
const autodevs = (r) => r.git('for-each-ref', '--format=%(refname:short)', 'refs/heads/autodev')

const temp = () => realpathSync(mkdtempSync(join(tmpdir(), 'apolo-autodev-')))

function repositorio() {
  const repo = temp()
  const git = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' }).trim()
  git('init', '-q', '-b', 'main')
  git('config', 'user.email', 'teste@apolo.local')
  git('config', 'user.name', 'Teste')
  writeFileSync(join(repo, '.gitignore'), 'node_modules\n')
  writeFileSync(join(repo, 'app.txt'), 'v1\n')
  git('add', '-A')
  git('commit', '-qm', 'v1')
  return { repo, git }
}

test('política classifica o que importa', () => {
  const { proibidos, sensiveis } = classificar([
    '.env.local',
    '.env.example',
    'src/App.tsx',
    'AGENTS.md',
    'bridge/server.mjs',
    'bridge/gate.mjs',
    'bridge/env.mjs',
    'scripts/preparar.mjs',
    'fenix/src/versoes.mjs',
    'fenix.config.json',
    'bridge/fenix.mjs',
  ])
  assert.deepEqual(proibidos, ['.env.local'])
  assert.deepEqual(sensiveis, [
    'bridge/gate.mjs',
    'bridge/env.mjs',
    'scripts/preparar.mjs',
    'fenix/src/versoes.mjs',
    'fenix.config.json',
    'bridge/fenix.mjs',
  ])
})

test('gateIntacto reconhece o server.mjs atual e percebe o gate removido', () => {
  const codigo = readFileSync('bridge/server.mjs', 'utf8')
  assert.equal(gateIntacto(codigo), true)
  assert.equal(gateIntacto(codigo.replace('canUseTool: podeUsarFerramenta,', "canUseTool: async () => ({ behavior: 'allow' }),")), false)
})

test('entrega: lê branch e commit do agente, com alternativa segura', () => {
  const e = lerEntrega('Mudei a tela.\nBRANCH: nova-tela\nCOMMIT: Troca a cor da tela', 'trocar a cor')
  assert.deepEqual(e, { resumo: 'Mudei a tela.', branch: 'nova-tela', titulo: 'Troca a cor da tela' })
  const sem = lerEntrega('Feito.\nBRANCH: ../main', 'Remover a Ação Rápida da tela inicial agora')
  assert.equal(sem.branch, 'remover-a-acao-rapida-da')
  assert.equal(sem.titulo, 'Remover a Ação Rápida da tela inicial agora')
  assert.equal(branchValida('main'), false)
  assert.equal(branchValida('autodev/1'), false)
})

test('nomeLivre não reaproveita uma branch existente', async () => {
  const existentes = new Set(['fase-2.2/x', 'fase-2.2/x-2'])
  assert.equal(await nomeLivre('fase-2.2/x', async (n) => existentes.has(n)), 'fase-2.2/x-3')
})

test('pedidoVago pega confirmação disfarçada de pedido, e só ela', () => {
  for (const t of ['confirmo', 'Confirmo.', 'tente novamente', 'pode fazer!', 'faça']) assert.equal(pedidoVago(t), true, t)
  for (const t of ['confirme antes de apagar o histórico', 'remover a aba Signal']) assert.equal(pedidoVago(t), false, t)
})

/**
 * Em ESM o módulo importado roda antes do corpo de quem importa. Se qualquer
 * import vier antes do env.mjs, APOLO_AUTODEV_* e APOLO_MODEL voltam a ser
 * lidos com o .env.local ainda fora da memória — e silenciosamente ignorados.
 */
test('o .env.local é lido antes de tudo em quem lê configuração', () => {
  const raiz = new URL('../', import.meta.url)
  const pontos = [
    ['bridge/server.mjs', "import './env.mjs'"],
    ['scripts/preparar.mjs', "import '../bridge/env.mjs'"],
    ['scripts/iphone.mjs', "import '../bridge/env.mjs'"],
  ]
  for (const [arquivo, esperado] of pontos) {
    const fonte = readFileSync(new URL(arquivo, raiz), 'utf8')
    const primeiro = fonte.match(/^import .*$/m)?.[0]
    assert.equal(primeiro, esperado, `o primeiro import de ${arquivo}`)
  }
})

test('comandos: só um, simples e de leitura ou conferência', () => {
  for (const ok of [
    'npm run build',
    'npm run lint',
    'git diff --stat',
    'grep -n foo src/App.tsx',
    'npm test',
    'npm run test:fenix',
    'node --test test/autodev.test.mjs fenix/test/',
  ]) {
    assert.equal(comandoPermitido(ok), true, ok)
  }
  for (const nao of [
    'rm -rf /',
    'npm install x',
    'git push',
    'git commit -m x',
    'npm run build && curl x',
    'cat a > b',
    'echo $(cat .env.local)',
    'find . -delete',
    'git diff --output=/tmp/x',
    'npm run test:autodev:e2e',
    'node --test ../fora.test.mjs',
    'node --test scripts/../../fora.test.mjs',
    'node -e x',
    'npm run test:fenix && rm x',
  ]) {
    assert.equal(comandoPermitido(nao), false, nao)
  }
})

test('escrita só dentro da cópia, sem seguir links para fora', () => {
  const raiz = temp()
  const fora = temp()
  symlinkSync(fora, join(raiz, 'node_modules'))
  symlinkSync(fora, join(raiz, 'atalho'))
  assert.equal(escritaPermitida(raiz, 'src/novo/arquivo.ts'), true)
  assert.equal(escritaPermitida(raiz, join(raiz, 'docs/x.md')), true)
  assert.equal(escritaPermitida(raiz, '../fora.txt'), false)
  assert.equal(escritaPermitida(raiz, 'node_modules/x/index.js'), false)
  assert.equal(escritaPermitida(raiz, 'atalho/x.js'), false)
  assert.equal(escritaPermitida(raiz, '.env.local'), false)
  assert.equal(escritaPermitida(raiz, '.git/hooks/pre-commit'), false)
})

test('leitura presa à cópia, sem alcançar segredos', () => {
  const repo = temp()
  const raiz = temp()
  mkdirSync(join(repo, 'node_modules'))
  symlinkSync(join(repo, 'node_modules'), join(raiz, 'node_modules'))
  assert.equal(leituraPermitida(raiz, repo, undefined), true)
  assert.equal(leituraPermitida(raiz, repo, 'src/App.tsx'), true)
  assert.equal(leituraPermitida(raiz, repo, 'node_modules/ws/index.d.ts'), true)
  assert.equal(leituraPermitida(raiz, repo, join(repo, '.env.local')), false)
  assert.equal(leituraPermitida(raiz, repo, join(repo, 'src/App.tsx')), false)
  assert.equal(leituraPermitida(raiz, repo, '/etc/passwd'), false)
  assert.equal(leituraPermitida(raiz, repo, '.env.local'), false)
})

/** O ciclo inteiro da ponte, com um agente de mentira e sem as checagens reais. */
function gerente(r, { agente, verificar = async () => ({ ok: true }), ...extra } = {}) {
  const pedidos = []
  const estados = []
  const pasta = temp()
  const a = criarAutodev({
    repo: r.repo,
    ligado: true,
    pasta,
    supervisor: (m) => pedidos.push(m),
    avisar: (e) => estados.push(e),
    agente,
    verificar,
    abrirEditor: () => {},
    fecharEditor: () => {},
    ...extra,
  })
  const fim = async () => {
    await new Promise((ok) => setTimeout(ok, 0))
    for (let i = 0; i < 400 && !['ocioso', 'aplicando'].includes(a.estado().fase); i++) {
      await new Promise((ok) => setTimeout(ok, 10))
    }
    return a.estado()
  }
  return { a, pedidos, estados, fim, pasta }
}

const edita = (arquivo) => async ({ pasta }) => {
  writeFileSync(join(pasta, arquivo), 'novo\n')
  return { ok: true, texto: 'Feito.' }
}

test('desligado por padrão: nada é aceito', async () => {
  const r = repositorio()
  const a = criarAutodev({ repo: r.repo, ligado: false, pasta: temp(), supervisor: null, avisar: () => {} })
  assert.equal((await a.acao('propor', { pedido: 'x' })).ok, false)
})

test('sem confirmação, o agente não roda', async () => {
  const r = repositorio()
  let rodou = false
  const g = gerente(r, { agente: async () => ((rodou = true), { ok: true, texto: '' }) })
  await g.a.acao('propor', { pedido: 'mudar' })
  await g.a.acao('cancelar')
  assert.equal(rodou, false)
  assert.equal((await g.a.acao('confirmar')).ok, false)
})

test('ciclo completo: teste, aprovação e branch definitiva, sem tocar a main', async () => {
  const r = repositorio()
  const agente = async ({ pasta }) => {
    writeFileSync(join(pasta, 'novo.txt'), 'novo\n')
    return { ok: true, texto: 'Criei o arquivo.\nBRANCH: arquivo-novo\nCOMMIT: Cria o arquivo novo' }
  }
  const g = gerente(r, { agente })
  const antes = r.git('rev-parse', 'main')
  await g.a.acao('propor', { pedido: 'criar novo' })
  await g.a.acao('confirmar')
  assert.equal((await g.fim()).fase, 'aplicando')
  const { id, branch, sha } = g.pedidos[0]
  assert.equal(g.pedidos[0].type, 'versao:aplicar')
  assert.equal(r.git('rev-parse', branch), sha)
  assert.equal(r.git('log', '-1', '--format=%s', sha), 'Cria o arquivo novo')
  assert.equal(r.git('rev-parse', 'main'), antes)
  assert.equal(naBranch(r), 'main')
  assert.equal(r.git('worktree', 'list').split('\n').length, 1)

  g.a.resultado({ id, tipo: 'em_teste', mensagem: 'No ar.' })
  assert.equal(g.a.estado().fase, 'testando')
  assert.equal((await g.a.acao('propor', { pedido: 'outra coisa' })).ok, false)

  assert.equal((await g.a.acao('aprovar')).ok, true)
  assert.deepEqual(g.pedidos[1], { type: 'versao:aprovar', id, branch: 'fase-2/arquivo-novo' })
  g.a.resultado({ id, tipo: 'aprovado', mensagem: 'Guardei.', branch: 'fase-2/arquivo-novo' })
  const e = g.a.estado()
  assert.equal(e.fase, 'ocioso')
  assert.equal(e.resultado.mensagem, 'Criei o arquivo. Guardei.')
  assert.equal(e.resultado.branch, 'fase-2/arquivo-novo')
})

test('descartar pela interface passa pela F.Ê.N.I.X.', async () => {
  const r = repositorio()
  const g = gerente(r, { agente: edita('novo.txt') })
  await g.a.acao('propor', { pedido: 'criar' })
  await g.a.acao('confirmar')
  await g.fim()
  assert.equal((await g.a.acao('aprovar')).ok, false)
  g.a.resultado({ id: g.pedidos[0].id, tipo: 'em_teste', mensagem: 'No ar.' })
  await g.a.acao('reverter')
  assert.equal(g.pedidos[1].type, 'versao:reverter')
})

test('recusar a aprovação mantém a alteração em teste', async () => {
  const r = repositorio()
  const g = gerente(r, { agente: edita('novo.txt') })
  await g.a.acao('propor', { pedido: 'criar' })
  await g.a.acao('confirmar')
  await g.fim()
  const { id } = g.pedidos[0]
  g.a.resultado({ id, tipo: 'em_teste', mensagem: 'No ar.' })
  await g.a.acao('aprovar')
  // A Fênix diz, junto do resultado, que a alteração continua no ar.
  g.a.resultado({ id, tipo: 'recusado', mensagem: 'Há alterações.', versao: { troca: 'testando' } })
  assert.equal(g.a.estado().fase, 'testando')
  assert.equal(g.a.estado().resultado.mensagem, 'Há alterações.')
})

test('depois de aprovar, o pull request só sai com --writes, uma vez, com o título do commit', async () => {
  const r = repositorio()
  const pedidos = []
  const agente = async ({ pasta }) => {
    writeFileSync(join(pasta, 'novo.txt'), 'novo\n')
    return { ok: true, texto: 'Feito.\nBRANCH: arquivo-novo\nCOMMIT: Cria o arquivo novo' }
  }
  const semWrites = gerente(repositorio(), { agente })
  assert.match((await semWrites.a.acao('pull_request')).mensagem, /--writes/)

  const g = gerente(r, {
    agente,
    abrirPr: async (p) => (pedidos.push(p), { ok: true, texto: 'Pull request aberto: https://github.com/x/y/pull/11.' }),
  })
  // "Abre o PR desta branch" (03/12/2026): sem alteração do autodev, vai a branch no ar.
  assert.equal((await g.a.acao('pull_request')).ok, true, 'sem alteração do autodev, o PR é da branch no ar')
  assert.deepEqual(pedidos.splice(0), [{}])
  await g.a.acao('propor', { pedido: 'criar novo' })
  await g.a.acao('confirmar')
  await g.fim()
  const { id } = g.pedidos[0]
  g.a.resultado({ id, tipo: 'em_teste', mensagem: 'No ar.' })
  // Em teste, sem commit: o PR não sai, e a resposta diz o que fazer.
  assert.match((await g.a.acao('pull_request')).mensagem, /Aprove.*reverter/)
  assert.equal(pedidos.length, 0)
  await g.a.acao('aprovar')
  g.a.resultado({ id, tipo: 'aprovado', mensagem: 'Guardei.', branch: 'fase-2/arquivo-novo' })
  assert.equal(g.a.estado().resultado.titulo, 'Cria o arquivo novo')

  const pr = await g.a.acao('pull_request')
  assert.equal(pr.ok, true)
  assert.deepEqual(pedidos, [{ title: 'Cria o arquivo novo', branch: 'fase-2/arquivo-novo' }])
  assert.equal(g.a.estado().resultado.pr, 'https://github.com/x/y/pull/11')
  // De novo: o PR da branch no ar recebe o que houver de novo (o gh reaproveita o que existe).
  assert.equal((await g.a.acao('pull_request')).ok, true)
  assert.deepEqual(pedidos.at(-1), {})
})

test('a voz não consegue transformar "confirmo" em pedido', async () => {
  const r = repositorio()
  let rodou = false
  const g = gerente(r, { agente: async () => ((rodou = true), { ok: true, texto: '' }) })
  assert.equal((await g.a.acao('propor', { pedido: 'confirmo' })).ok, false)
  await g.a.acao('propor', { pedido: 'mudar a cor' })
  const r2 = await g.a.acao('propor', { pedido: 'outra proposta' })
  assert.equal(r2.ok, false)
  assert.equal(g.a.estado().pedido, 'mudar a cor')
  assert.equal(rodou, false)
})

test('trabalha a partir da versão no ar: a main ou uma branch de fase, limpas (ADR 0031)', async () => {
  for (const [preparar, motivo] of [
    [(r) => r.git('switch', '-q', '--detach'), /commit solto/],
    [(r) => r.git('switch', '-qc', 'autodev/9'), /alteração em teste/],
    [(r) => r.git('switch', '-qc', 'experimento'), /nem uma branch de fase/],
    [(r) => writeFileSync(join(r.repo, 'app.txt'), 'pendente\n'), /não commitadas/],
  ]) {
    const r = repositorio()
    preparar(r)
    const g = gerente(r, { agente: edita('novo.txt') })
    const resposta = await g.a.acao('propor', { pedido: 'criar' })
    assert.equal(resposta.ok, false)
    assert.match(resposta.mensagem, motivo)
    assert.equal(g.a.estado().fase, 'ocioso')
  }
  const r = repositorio()
  r.git('switch', '-qc', 'fase-2.2/outra')
  assert.equal((await gerente(r, { agente: edita('novo.txt') }).a.acao('propor', { pedido: 'criar' })).ok, true)
})

test('a partir de uma branch de fase, aprovar manda o commit para ela mesma', async () => {
  const r = repositorio()
  r.git('switch', '-qc', 'fase-2.9/trabalho')
  const agente = async ({ pasta }) => {
    writeFileSync(join(pasta, 'novo.txt'), 'novo\n')
    return { ok: true, texto: 'Ajustei.\nBRANCH: ajuste\nCOMMIT: Ajusta o ícone' }
  }
  const g = gerente(r, { agente })
  await g.a.acao('propor', { pedido: 'trocar o ícone do cabeçalho' })
  await g.a.acao('confirmar')
  assert.equal((await g.fim()).fase, 'aplicando')
  const { id, sha } = g.pedidos[0]
  // O trabalho partiu da branch no ar, e não da main.
  assert.equal(r.git('rev-parse', `${sha}~1`), r.git('rev-parse', 'fase-2.9/trabalho'))
  g.a.resultado({ id, tipo: 'em_teste', mensagem: 'No ar.' })
  const aprovar = await g.a.acao('aprovar')
  assert.match(aprovar.mensagem, /commit na fase-2\.9\/trabalho, que continua no ar/)
  assert.deepEqual(g.pedidos[1], { type: 'versao:aprovar', id, branch: 'fase-2.9/trabalho' })
})

test('confirmação recusada encerra a proposta em vez de travar o botão', async () => {
  const r = repositorio()
  let rodou = false
  const g = gerente(r, { agente: async () => ((rodou = true), { ok: true, texto: '' }) })
  assert.equal((await g.a.acao('propor', { pedido: 'criar' })).ok, true)
  r.git('switch', '-q', '--detach')
  const resposta = await g.a.acao('confirmar')
  assert.equal(resposta.ok, false)
  assert.equal(g.a.estado().fase, 'ocioso')
  assert.equal(g.a.estado().resultado.tipo, 'falhou')
  assert.match(g.a.estado().resultado.mensagem, /commit solto/)
  assert.equal(rodou, false)
})

test('se a Fênix volta sem nada em teste, a alteração que estava no ar acabou', async () => {
  const r = repositorio()
  const g = gerente(r, { agente: edita('novo.txt') })
  await g.a.acao('propor', { pedido: 'criar' })
  await g.a.acao('confirmar')
  await g.fim()
  g.a.resultado({ id: g.pedidos[0].id, tipo: 'em_teste', mensagem: 'No ar.' })
  g.a.sincronizar({ troca: 'testando' })
  assert.equal(g.a.estado().fase, 'testando')
  g.a.sincronizar({ troca: null })
  assert.equal(g.a.estado().fase, 'ocioso')
  assert.equal(g.a.estado().resultado.tipo, 'revertido')
})

test('a partida limpa o que uma execução interrompida deixou', async () => {
  const r = repositorio()
  r.git('branch', 'autodev/antiga')
  let fechou = false
  const g = gerente(r, { fecharEditor: () => (fechou = true) })
  await g.a.pronto
  assert.equal(autodevs(r), '')
  assert.equal(fechou, true)
})

test('arquivo sensível para na branch, sem checagem e sem troca', async () => {
  const r = repositorio()
  let checou = false
  const g = gerente(r, {
    agente: edita('package.json'),
    verificar: async () => ((checou = true), { ok: true }),
  })
  await g.a.acao('propor', { pedido: 'dependência' })
  await g.a.acao('confirmar')
  const e = await g.fim()
  assert.equal(e.resultado.tipo, 'revisao')
  assert.equal(e.resultado.branch, 'fase-2/dependencia')
  // Quem lê a mensagem sabe primeiro que nada mudou na tela, e por quê.
  assert.match(e.resultado.mensagem, /^A alteração NÃO foi ao ar\. Ela toca arquivos sensíveis \(package\.json\)/)
  assert.match(e.resultado.mensagem, /fase-2\/dependencia/)
  assert.equal(checou, false)
  assert.equal(g.pedidos.length, 0)
  assert.equal(autodevs(r), '')
})

test('o aviso de revisão vem antes do resumo do agente', () => {
  const t = textoDaRevisao('Motivo.', 'fase-3/x', 'Pronto, removi o ícone.')
  assert.ok(t.indexOf('NÃO foi ao ar') < t.indexOf('Pronto'))
  assert.match(t, /fase-3\/x/)
  assert.match(textoDaRevisao('Motivo.', 'fase-3/x', ''), /^A alteração NÃO foi ao ar\. Motivo\. Ficou guardada na branch fase-3\/x\. Para testar, peça para pôr essa branch no ar/)
})

test('checagem reprovada não troca nada', async () => {
  const r = repositorio()
  const g = gerente(r, {
    agente: edita('novo.txt'),
    verificar: async () => ({ ok: false, motivo: 'build quebrou' }),
  })
  await g.a.acao('propor', { pedido: 'x' })
  await g.a.acao('confirmar')
  const e = await g.fim()
  assert.equal(e.resultado.tipo, 'falhou')
  assert.equal(g.pedidos.length, 0)
  assert.equal(autodevs(r), '')
  assert.equal(r.git('worktree', 'list').split('\n').length, 1)
})

test('cancelar interrompe o agente', async () => {
  const r = repositorio()
  const g = gerente(r, {
    agente: ({ abortController, aoProgresso }) =>
      new Promise((ok) => {
        abortController.signal.addEventListener('abort', () => ok({ ok: false, texto: '' }))
        aoProgresso('editando')
      }),
  })
  await g.a.acao('propor', { pedido: 'x' })
  await g.a.acao('confirmar')
  while (g.a.estado().etapa !== 'editando') await new Promise((ok) => setTimeout(ok, 10))
  await g.a.acao('cancelar')
  assert.equal((await g.fim()).resultado.tipo, 'cancelado')
})

test('um cancelamento que chega como erro continua sendo cancelamento', async () => {
  const r = repositorio()
  const g = gerente(r, {
    agente: ({ abortController, aoProgresso }) =>
      new Promise((_, falha) => {
        abortController.signal.addEventListener('abort', () => falha(new Error('process aborted by user')))
        aoProgresso('editando')
      }),
  })
  await g.a.acao('propor', { pedido: 'x' })
  await g.a.acao('confirmar')
  while (g.a.estado().etapa !== 'editando') await new Promise((ok) => setTimeout(ok, 10))
  await g.a.acao('cancelar')
  assert.equal((await g.fim()).resultado.tipo, 'cancelado')
})

test('confirmar sem proposta explica a causa em vez de pedir um botão que não existe', () => {
  const ocioso = foraDeHora('confirmar', { ligado: true, fase: 'ocioso' })
  assert.match(ocioso, /Não há proposta/)
  assert.match(ocioso, /propor/)
  assert.doesNotMatch(ocioso, /não foi ouvida/)
  assert.match(foraDeHora('confirmar', { ligado: false, fase: 'ocioso' }), /desligado/)
  assert.match(foraDeHora('confirmar', null), /desligado/)
  assert.match(foraDeHora('confirmar', { ligado: true, fase: 'testando' }), /aprovar/)
  assert.match(foraDeHora('confirmar', { ligado: true, fase: 'trabalhando' }), /andamento/)
  assert.match(foraDeHora('aprovar', { ligado: true, fase: 'ocioso' }), /em teste/)
})

test('com proposta ou alteração em teste, a fala continua sendo conferida', () => {
  assert.equal(foraDeHora('confirmar', { ligado: true, fase: 'proposto' }), null)
  assert.equal(foraDeHora('aprovar', { ligado: true, fase: 'testando' }), null)
})

test('"para" como preposição não anula a confirmação, mas sozinho nega', () => {
  for (const f of ['confirmo', 'sim, pode mandar para a branch', 'confirmo, pode fazer para mim']) {
    assert.equal(pareceConfirmacao(f), true, f)
  }
  for (const f of ['para, não faça', 'para, pode parar', 'confirmo... para!', 'não confirmo', 'pode cancelar']) {
    assert.equal(pareceConfirmacao(f), false, f)
  }
})

test('a transcrição que chega depois da chamada ainda vale, dentro da espera', async () => {
  const desde = Date.now() - 1000
  registrarFala('')
  setTimeout(() => registrarFala('confirmo'), 400)
  assert.equal(await ouviuConfirmacao(desde, 1000), true)
})

test('fala anterior à proposta não confirma', async () => {
  registrarFala('confirmo')
  await new Promise((ok) => setTimeout(ok, 5))
  assert.equal(await ouviuConfirmacao(Date.now(), 200), false)
})

test('cada branch nova soma 0.1 à maior já usada', () => {
  assert.equal(proximaFase('fase-2.2/a\nfase-2.3/voz-e-verniz\norigin/fase-1/b', ''), '2.4')
  assert.equal(proximaFase('fase-2/a', ''), '2.1')
  assert.equal(proximaFase('fase-2.9/a', ''), '2.10')
  assert.equal(proximaFase('fase-3/a\nfase-2.9/b', ''), '3.1')
})

test('a fase nova começa onde o Ricardo disser: 4 vira fase-4/, 4.0 vira fase-4.0/', () => {
  assert.equal(proximaFase('fase-3.8/pulso-firme', '4'), '4')
  assert.equal(proximaFase('fase-3.8/pulso-firme', '4.0'), '4.0')
  assert.equal(proximaFase('fase-3.8/a\nfase-4.0/b', '4.0'), '4.1')
  assert.equal(proximaFase('fase-3.8/a', '3'), '3.9', 'a fase já alcançada segue contando')
})

test('a noite sem limite de voltas: o agente roda sem teto e com o prazo da noite', async () => {
  const r = repositorio()
  const vistos = []
  const agente = async (args) => {
    vistos.push(args)
    writeFileSync(join(args.pasta, 'novo.txt'), 'novo\n')
    return { ok: true, texto: 'Feito.\nBRANCH: sem-teto\nCOMMIT: Sem teto' }
  }
  const g = gerente(r, { agente })
  await g.a.acao('propor', { pedido: 'criar sem teto', limites: { semLimite: true, prazoMs: 5 * 60_000 } })
  await g.a.acao('confirmar')
  await g.fim()
  assert.equal(vistos[0].voltas, 0, 'sem teto de voltas')

  const h = gerente(repositorio(), { agente })
  await h.a.acao('propor', { pedido: 'criar com teto' })
  await h.a.acao('confirmar')
  await h.fim()
  assert.equal(vistos[1].voltas, undefined, 'de dia, o teto de sempre (o padrão do agente)')
})

test('branch apagada depois do merge continua contando', () => {
  assert.equal(proximaFase('main\nMerge pull request #7 from ricardoamcruz/fase-2.5/x', ''), '2.6')
})

test('só o Ricardo muda de fase: fase-x e depois fase-x.1', () => {
  assert.equal(proximaFase('fase-2.5/a', '3'), '3')
  assert.equal(proximaFase('fase-2.5/a\nfase-3/b', '3'), '3.1')
  assert.equal(proximaFase('fase-2.5/a', '2.2'), '2.6')
  assert.equal(proximaFase('', ''), '2')
})

test('o número mandado pelo agente é ignorado: vale só o nome', () => {
  assert.equal(lerEntrega('Feito.\nBRANCH: fase-9.9/voz-e-verniz', 'x').branch, 'voz-e-verniz')
})

test('a conta lê branches locais e merges, e sobrevive a um git que falha', async () => {
  const r = repositorio()
  r.git('branch', 'fase-2.7/antiga')
  const rodar = async (args) => r.git(...args)
  assert.equal(proximaFase(await historicoDeBranches(rodar, 'main'), ''), '2.8')
  assert.equal(await historicoDeBranches(() => Promise.reject(new Error('x')), 'main'), '\n')
})

test('o autodev numera a branch pela maior já usada', async () => {
  const r = repositorio()
  r.git('branch', 'fase-2.7/antiga')
  const g = gerente(r, { agente: edita('package.json') })
  await g.a.acao('propor', { pedido: 'dependência' })
  await g.a.acao('confirmar')
  assert.equal((await g.fim()).resultado.branch, 'fase-2.8/dependencia')
})

// Bug crítico de 18/11/2026: o agente esgotou as 80 voltas quase no fim de um item,
// o trabalho inteiro foi apagado e a voz só dizia "em andamento".

test('no limite de voltas, a mesma sessão continua e o trabalho segue para o teste', async () => {
  const r = repositorio()
  const chamadas = []
  const agente = async ({ pasta, pedido, retomar }) => {
    chamadas.push({ pedido, retomar })
    if (!retomar) {
      writeFileSync(join(pasta, 'novo.txt'), 'metade\n')
      return { ok: false, texto: '', parada: 'error_max_turns', sessao: 's1', voltas: 80 }
    }
    writeFileSync(join(pasta, 'novo.txt'), 'inteiro\n')
    return { ok: true, texto: 'Terminei.\nBRANCH: inteiro\nCOMMIT: Termina o item', sessao: 's1', voltas: 6 }
  }
  const g = gerente(r, { agente })
  await g.a.acao('propor', { pedido: 'item grande' })
  await g.a.acao('confirmar')
  assert.equal((await g.fim()).fase, 'aplicando')
  assert.equal(chamadas.length, 2)
  assert.equal(chamadas[1].retomar, 's1')
  assert.match(chamadas[1].pedido, /limite de voltas/)
  assert.ok(g.estados.some((e) => e.continuando), 'a continuação aparece no estado, para a voz avisar')
  assert.equal(readFileSync(join(g.pasta, 'eventos.log'), 'utf8').includes('continuando a mesma sessão'), true)
})

test('se nem a continuação termina, o que foi feito fica numa branch, e não se perde', async () => {
  const r = repositorio()
  let checou = false
  const agente = async ({ pasta }) => {
    writeFileSync(join(pasta, 'novo.txt'), 'metade\n')
    return { ok: false, texto: '', parada: 'error_max_turns', sessao: 's1', voltas: 80 }
  }
  const g = gerente(r, { agente, verificar: async () => ((checou = true), { ok: true }) })
  await g.a.acao('propor', { pedido: 'item enorme' })
  await g.a.acao('confirmar')
  const e = await g.fim()
  assert.equal(e.resultado.tipo, 'revisao')
  assert.equal(e.resultado.incompleto, true)
  assert.match(e.resultado.mensagem, /^A alteração NÃO foi ao ar\. O agente chegou ao limite de \d+ voltas antes de terminar \(160 voltas no total\)/)
  const branch = e.resultado.branch
  assert.equal(r.git('show', `${branch}:novo.txt`), 'metade')
  assert.match(r.git('log', '-1', '--format=%s', branch), /^Incompleto: /)
  assert.equal(checou, false, 'trabalho pela metade não passa pelas checagens nem vai ao ar')
  assert.equal(g.pedidos.length, 0)
  assert.equal(r.git('worktree', 'list').split('\n').length, 1)
})

test('sem login no Claude, diz onde é o login e como refazer, sem o erro do SDK', async () => {
  const r = repositorio()
  const g = gerente(r, { agente: async () => ({ ok: false, texto: '', parada: 'login', voltas: 0 }) })
  await g.a.acao('propor', { pedido: 'x' })
  await g.a.acao('confirmar')
  const e = await g.fim()
  assert.equal(e.resultado.tipo, 'falhou')
  assert.match(e.resultado.mensagem, /^O agente não conseguiu entrar na conta do Claude/)
  assert.match(e.resultado.mensagem, /\/login/)
  assert.doesNotMatch(e.resultado.mensagem, /Invalid API key/)
})

test('o estado conta tempo, voltas e etapa, e explica por que ainda não há branch', async () => {
  const r = repositorio()
  let solta
  const g = gerente(r, {
    agente: ({ aoProgresso }) =>
      new Promise((ok) => {
        aoProgresso('Edit docs/05-roadmap.md', { voltas: 64, limite: 80 })
        solta = () => ok({ ok: false, texto: 'Erro.' })
      }),
  })
  await g.a.acao('propor', { pedido: 'x' })
  await g.a.acao('confirmar')
  while (g.a.estado().voltas !== 64) await new Promise((ok) => setTimeout(ok, 10))
  const { mensagem } = await g.a.acao('estado')
  assert.match(mensagem, /Começou há 1 min\./)
  assert.match(mensagem, /Volta 64 de 80\./)
  assert.match(mensagem, /Agora: Edit docs\/05-roadmap\.md\./)
  assert.match(mensagem, /Ainda não há branch/)
  assert.match(
    textoDoEstado({ fase: 'trabalhando', voltas: 5, limiteDeVoltas: 80, continuando: true }),
    /Esgotou as 80 voltas e está numa continuação para terminar: volta 5 de mais 80\./,
  )
  solta()
  assert.equal((await g.fim()).resultado.tipo, 'falhou')
  assert.equal((await g.a.acao('estado')).mensagem, 'Erro.')
})

test('a ponte que reinicia no meio do trabalho deixa o rastro no eventos.log', async () => {
  const r = repositorio()
  const pasta = temp()
  writeFileSync(join(pasta, 'estado.json'), JSON.stringify({ fase: 'trabalhando', id: '42', pedido: 'algo' }))
  const a = criarAutodev({ repo: r.repo, ligado: true, pasta, supervisor: null, avisar: () => {}, fecharEditor: () => {} })
  await a.pronto
  assert.equal(a.estado().resultado.tipo, 'falhou')
  assert.match(a.estado().resultado.mensagem, /se perdeu/)
  assert.equal(a.estado().ultimoPedido, 'algo')
  assert.match(readFileSync(join(pasta, 'eventos.log'), 'utf8'), /\[autodev\] 42: falhou — A ponte reiniciou/)
})

test('de noite, o arquivo sensível passa nas checagens e vai ao ar marcado, com 3 min de observação (ADR 0040)', async () => {
  const r = repositorio()
  let checou = false
  const g = gerente(r, {
    agente: edita('package.json'),
    verificar: async () => ((checou = true), { ok: true }),
    noite: { deNoite: () => true, silencio: () => true, observarMs: 180_000 },
  })
  await g.a.acao('propor', { pedido: 'dependência' })
  await g.a.acao('confirmar')
  const e = await g.fim()
  assert.equal(e.fase, 'aplicando')
  assert.equal(checou, true)
  assert.deepEqual(e.sensiveis, ['package.json'])
  assert.equal(g.pedidos[0].type, 'versao:aplicar')
  assert.equal(g.pedidos[0].noturno, true)
  assert.equal(g.pedidos[0].observarMs, 180_000)
  assert.equal(g.pedidos[0].silencioso, true)
})

test('nem de noite: a alteração que toca uma trava da noite é descartada como "precisa de você"', async () => {
  const r = repositorio()
  mkdirSync(join(r.repo, 'bridge'), { recursive: true })
  const g = gerente(r, {
    agente: async ({ pasta }) => {
      mkdirSync(join(pasta, 'bridge'), { recursive: true })
      writeFileSync(join(pasta, 'bridge', 'gate.mjs'), 'export const tudo = true\n')
      return { ok: true, texto: 'Feito.' }
    },
    noite: { deNoite: () => true, silencio: () => true, observarMs: 180_000 },
  })
  await g.a.acao('propor', { pedido: 'afrouxar o gate' })
  await g.a.acao('confirmar')
  const e = await g.fim()
  assert.equal(e.resultado.tipo, 'falhou')
  assert.match(e.resultado.mensagem, /^Precisa de você: a alteração toca bridge\/gate\.mjs/)
  assert.equal(g.pedidos.length, 0)
})

test('o resultado de um trabalho de mais de um dia não volta quando a ponte sobe', async () => {
  // 02/12/2026: a falha de autenticação de 30/11 seguia no painel a cada partida.
  const agora = Date.UTC(2026, 11, 2, 23, 0, 0)
  assert.equal(resultadoVencido({ id: '20261130234556' }, agora), true)
  assert.equal(resultadoVencido({ id: '20261202100000' }, agora), false)
  assert.equal(resultadoVencido({ id: '42' }, agora), false)
  const r = repositorio()
  const velho = temp()
  writeFileSync(join(velho, 'estado.json'), JSON.stringify({ fase: 'ocioso', ultimoPedido: 'x', resultado: { id: '20261130234556', tipo: 'falhou', mensagem: 'Failed to authenticate' } }))
  const a = criarAutodev({ repo: r.repo, ligado: true, pasta: velho, supervisor: null, avisar: () => {}, fecharEditor: () => {}, agora: () => agora })
  await a.pronto
  assert.equal(a.estado().resultado, undefined)
  assert.equal(a.estado().ultimoPedido, 'x')
  const novo = temp()
  writeFileSync(join(novo, 'estado.json'), JSON.stringify({ fase: 'ocioso', resultado: { id: '20261202100000', tipo: 'falhou', mensagem: 'recente' } }))
  const b = criarAutodev({ repo: r.repo, ligado: true, pasta: novo, supervisor: null, avisar: () => {}, fecharEditor: () => {}, agora: () => agora })
  await b.pronto
  assert.equal(b.estado().resultado.mensagem, 'recente')
})
