/**
 * Autodesenvolvimento: o A.P.O.L.O. altera o próprio código quando o Ricardo
 * pede e confirma (docs/adr/0011).
 *
 *   proposto → trabalhando → verificando → aplicando → testando → resultado
 *
 * Nada acontece na cópia em execução. O agente trabalha numa worktree separada,
 * a partir da versão que está no ar; a ponte confere o resultado e só então pede
 * à F.Ê.N.I.X. (fenix/, docs/adr/0025) para colocá-lo em teste. O Ricardo aprova
 * ou descarta, e se quebrar ela volta sozinha (docs/adr/0015). A ponte nunca é
 * quem faz a troca: ela é o que está sendo trocado.
 *
 * Um commit por alteração aprovada (docs/adr/0031): partindo de uma branch de
 * fase, o commit entra nela; partindo da main, nasce uma fase-x.y/nome. Nos dois
 * casos é ela que segue no ar, e o próximo pedido parte dali. A main só recebe
 * trabalho por pull request.
 */

import { execFile, spawn } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { obterLocal } from '../tls.mjs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { BASE, PASTA_AUTODEV, classificar, gateIntacto, travasTocadas } from './politica.mjs'
import { PARADAS, PEDIDO_DE_CONTINUAR, rodarAgente } from './agente.mjs'
import { abrirEditor as abrirEditorPadrao, fecharEditor as fecharEditorPadrao } from './editor.mjs'
import { historicoDeBranches, proximaFase } from '../branches.mjs'
import { branchValida, lerEntrega, nomeLivre, pedidoVago } from './entrega.mjs'

const exec = promisify(execFile)

const PROPOSTA_MS = 5 * 60_000
const LIMITE_MS = Number(process.env.APOLO_AUTODEV_LIMITE_MIN ?? 30) * 60_000
const CHECAGEM_MS = 5 * 60_000
/** Mais que a subida e a observação da F.Ê.N.I.X. somadas. */
const TROCA_MS = 5 * 60_000
const BUSCA_MS = 15_000
const EM_CURSO = new Set(['trabalhando', 'verificando', 'aplicando', 'testando'])

const git = async (cwd, ...args) =>
  (await exec('git', args, { cwd, maxBuffer: 16 * 1024 * 1024 })).stdout.trim()

const ultimasLinhas = (texto, n = 12) =>
  String(texto ?? '').trim().split('\n').slice(-n).join('\n').slice(-1500)

const portaLivre = () =>
  new Promise((resolve, reject) => {
    const s = createServer()
    s.on('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => resolve(port))
    })
  })

/** Sobe a ponte da cópia de trabalho, sem nenhum segredo, numa porta própria. */
async function ponteSobe(pasta) {
  const porta = await portaLivre()
  const { PATH, HOME } = process.env
  const filho = spawn(process.execPath, ['bridge/server.mjs'], {
    cwd: pasta,
    env: { PATH, HOME, APOLO_BRIDGE_PORT: String(porta) },
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  let erros = ''
  filho.stderr.on('data', (d) => (erros += d))
  let saiu = false
  filho.on('exit', () => (saiu = true))
  try {
    const limite = Date.now() + 20_000
    while (Date.now() < limite && !saiu) {
      const r = await obterLocal(`https://127.0.0.1:${porta}/health`).catch(() => null)
      if (r?.ok) return
      await new Promise((ok) => setTimeout(ok, 300))
    }
    throw new Error(`a ponte não subiu\n${ultimasLinhas(erros)}`)
  } finally {
    filho.kill('SIGKILL')
  }
}

/**
 * O texto de uma alteração estacionada: primeiro que ela não está no ar e onde
 * ficou, depois o que o agente fez.
 */
export function textoDaRevisao(motivo, branch, resumo) {
  // Sem isto, o caminho para testar não existia, e ele foi achado por baixo da Fênix (docs/adr/0038).
  const inicio =
    `A alteração NÃO foi ao ar. ${motivo} Ficou guardada na branch ${branch}. ` +
    'Para testar, peça para pôr essa branch no ar: a Fênix mostra o que muda, espera o sim e volta sozinha se quebrar.'
  return resumo ? `${inicio}\n\nO que foi feito: ${resumo}` : inicio
}

/** Depois disso, o resultado de um trabalho antigo deixa de voltar quando a ponte sobe. */
export const VALIDADE_DO_RESULTADO_MS = 24 * 60 * 60_000

/**
 * O resultado já passou da validade? A idade vem do id (AAAAMMDDHHMMSS, em UTC). Sem
 * isso, uma falha de dias atrás seguia no painel a cada partida, como se fosse nova.
 */
export function resultadoVencido(resultado, agora = Date.now()) {
  const m = String(resultado?.id ?? '').match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/)
  if (!m) return false
  const quando = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])
  return agora - quando >= VALIDADE_DO_RESULTADO_MS
}

const minutos = (ms) => Math.max(1, Math.round(ms / 60_000))

/**
 * Como está o trabalho, para a voz contar ao Ricardo: há quanto tempo, quantas
 * voltas do limite e o que está fazendo agora. "Em andamento", sozinho, escondia
 * um trabalho perto de esgotar o limite.
 */
export function textoDoEstado(estado, agora = Date.now()) {
  const { fase, etapa, resultado, inicio, voltas, limiteDeVoltas, continuando } = estado
  if (fase === 'ocioso') return resultado?.mensagem ?? 'Nenhum trabalho em andamento.'
  if (fase === 'proposto') return 'Há uma proposta aguardando a confirmação do Ricardo.'
  if (fase === 'testando') return 'A alteração está no ar, em teste, esperando ele aprovar ou descartar.'
  if (fase === 'aplicando') return `A Fênix está pondo a alteração no ar (${etapa ?? 'reiniciando'}).`
  const partes = [fase === 'verificando' ? 'Conferindo o trabalho: lint, tipos, build e testes.' : 'O agente está trabalhando.']
  if (inicio) partes.push(`Começou há ${minutos(agora - inicio)} min.`)
  if (voltas && limiteDeVoltas) {
    partes.push(
      continuando
        ? `Esgotou as ${limiteDeVoltas} voltas e está numa continuação para terminar: volta ${voltas} de mais ${limiteDeVoltas}.`
        : `Volta ${voltas} de ${limiteDeVoltas}.`,
    )
  }
  if (fase === 'trabalhando' && etapa) partes.push(`Agora: ${etapa}.`)
  // A branch só nasce depois das checagens: sem isto, a falta dela parece defeito.
  partes.push('Ainda não há branch: ela só é criada quando o trabalho termina e passa nas checagens.')
  return partes.join(' ')
}

/**
 * As checagens antes de trocar a versão.
 *
 * Chamadas direto, sem `npm run`: package.json é sensível, mas é melhor não
 * depender disso para saber o que executa aqui. `--force` porque o cache do tsc
 * fica em node_modules, compartilhado com a cópia em execução.
 */
async function verificarPadrao(pasta) {
  if (!gateIntacto(readFileSync(join(pasta, 'bridge/server.mjs'), 'utf8'))) {
    return { ok: false, motivo: 'A alteração tirou bridge/server.mjs do gate.' }
  }
  const bin = (nome) => join(pasta, 'node_modules', '.bin', nome)
  const passos = [
    ['lint', bin('oxlint'), []],
    ['tipos', bin('tsc'), ['-b', '--force']],
    ['build', bin('vite'), ['build']],
    // Os testes automatizados também, antes de a F.Ê.N.I.X. pôr a alteração no ar.
    // APOLO_AUTODEV_TESTES=0 pula: o teste de ponta a ponta, que já é o ciclo inteiro.
    ...(process.env.APOLO_AUTODEV_TESTES === '0' ? [] : [['testes', 'npm', ['test']]]),
  ]
  for (const [nome, cmd, args] of passos) {
    try {
      await exec(cmd, args, { cwd: pasta, timeout: CHECAGEM_MS, maxBuffer: 16 * 1024 * 1024 })
    } catch (err) {
      return { ok: false, motivo: `Falhou em ${nome}.\n${ultimasLinhas(err.stdout || err.stderr || err.message)}` }
    }
  }
  try {
    await ponteSobe(pasta)
  } catch (err) {
    return { ok: false, motivo: `Falhou ao iniciar: ${err.message}` }
  }
  return { ok: true }
}

/**
 * @param repo         a cópia do projeto em execução
 * @param ligado       APOLO_AUTODEV=1; sem isso, tudo é recusado
 * @param supervisor   envia uma mensagem à F.Ê.N.I.X.; null sem ela (`npm run bridge`)
 * @param avisar       recebe o estado a cada mudança
 * @param interfaces   quantas interfaces estão conectadas agora
 */
export function criarAutodev({
  repo,
  ligado,
  supervisor,
  avisar,
  interfaces = () => 0,
  pasta = PASTA_AUTODEV,
  agente = rodarAgente,
  verificar = verificarPadrao,
  abrirPr = null,
  abrirEditor = abrirEditorPadrao,
  fecharEditor = fecharEditorPadrao,
  // O modo noturno (docs/adr/0040): o item em curso é da noite? E a voz está muda?
  noite = { deNoite: () => false, silencio: () => false, observarMs: 3 * 60_000 },
  agora = Date.now,
}) {
  mkdirSync(pasta, { recursive: true })
  const arqEstado = join(pasta, 'estado.json')
  const arqEventos = join(pasta, 'eventos.log')

  const registrar = (linha) => {
    console.log(linha)
    try {
      appendFileSync(arqEventos, `${new Date().toISOString()} ${linha}\n`)
    } catch {
      /* o registro nunca interrompe o trabalho */
    }
  }

  let estado = { ligado, fase: 'ocioso' }
  try {
    const salvo = JSON.parse(readFileSync(arqEstado, 'utf8'))
    estado = { ...salvo, ligado }
    // A ponte morreu no meio do trabalho: o agente foi junto. Já 'aplicando' é
    // o caminho normal: quem subiu agora é a versão nova, e o resultado vem aí.
    if (estado.fase === 'trabalhando' || estado.fase === 'verificando') {
      const mensagem =
        'A ponte reiniciou no meio do trabalho, e o agente parou junto. O que ele tinha feito ' +
        'se perdeu; é preciso pedir de novo.'
      // Sem esta linha, um trabalho morto assim não deixava rastro nenhum.
      registrar(`[autodev] ${salvo.id}: falhou — ${mensagem}`)
      estado = {
        ligado,
        fase: 'ocioso',
        ultimoPedido: salvo.pedido ?? salvo.ultimoPedido,
        resultado: { id: salvo.id, tipo: 'falhou', mensagem },
      }
    }
    // Sem a Fênix não há troca possível. Com ela, quem diz se ainda há algo em
    // teste é o primeiro estado que ela manda (sincronizar, abaixo).
    const emTroca = estado.fase === 'aplicando' || estado.fase === 'testando'
    if (emTroca && !supervisor) estado.fase = 'ocioso'
    if (estado.fase === 'proposto') estado.fase = 'ocioso'
    if (estado.fase === 'ocioso' && resultadoVencido(estado.resultado, agora())) delete estado.resultado
  } catch {
    /* primeira vez */
  }

  let controle = null
  let esperaTroca = null

  const mudar = (patch) => {
    estado = { ...estado, ...patch }
    writeFileSync(arqEstado, JSON.stringify(estado, null, 2))
    avisar(estado)
  }

  const terminar = (id, tipo, mensagem, extra = {}) => {
    registrar(`[autodev] ${id}: ${tipo} — ${mensagem}`)
    controle = null
    mudar({
      fase: 'ocioso',
      id: undefined,
      pedido: undefined,
      limites: undefined,
      ultimoPedido: estado.pedido ?? estado.ultimoPedido,
      criadoEm: undefined,
      inicio: undefined,
      voltas: undefined,
      limiteDeVoltas: undefined,
      continuando: undefined,
      etapa: undefined,
      entrega: undefined,
      testeDesde: undefined,
      sensiveis: undefined,
      resultado: { id, tipo, mensagem, ...extra },
    })
  }

  /**
   * Uma troca cujo resultado nunca chegou não pode travar os próximos pedidos:
   * a F.Ê.N.I.X. pode ter caído entre aceitar e responder.
   */
  const vigiarTroca = () => {
    clearTimeout(esperaTroca)
    esperaTroca = setTimeout(() => {
      if (estado.fase === 'aplicando') {
        terminar(estado.id, 'falhou', 'A Fênix não informou o resultado da troca.')
      }
    }, TROCA_MS)
    esperaTroca.unref?.()
  }
  if (estado.fase === 'aplicando') vigiarTroca()

  async function limparCopias() {
    const raiz = join(pasta, 'worktrees')
    const lista = await git(repo, 'worktree', 'list', '--porcelain')
    for (const linha of lista.split('\n')) {
      const caminho = linha.startsWith('worktree ') ? linha.slice(9) : ''
      if (caminho.includes(raiz)) await git(repo, 'worktree', 'remove', '--force', caminho)
    }
    await git(repo, 'worktree', 'prune')
    rmSync(raiz, { recursive: true, force: true })
  }

  /** O que sobrou de uma execução interrompida: nada de autodev fica para trás. */
  async function limparRestos() {
    if (!ligado || estado.fase !== 'ocioso') return
    fecharEditor()
    await limparCopias()
    const branches = await git(repo, 'for-each-ref', '--format=%(refname:short)', 'refs/heads/autodev')
    for (const branch of branches.split('\n').filter(Boolean)) {
      await git(repo, 'branch', '-D', branch).catch(() => {})
    }
  }
  const pronto = limparRestos().catch((err) => console.error('[autodev] limpeza:', err.message))

  const existeBranch = (nome) =>
    git(repo, 'rev-parse', '--verify', '-q', `refs/heads/${nome}`).then(
      () => true,
      () => false,
    )

  /** O nome escolhido pelo agente, com o número da próxima branch. */
  const nomeDaBranch = async (nome) => {
    const historico = await historicoDeBranches((args) => git(repo, ...args), BASE)
    return nomeLivre(`fase-${proximaFase(historico)}/${nome}`, existeBranch)
  }

  const encerrarCopia = async () => {
    fecharEditor()
    await limparCopias()
  }

  /** Devolve como terminou, ou nada se seguiu para a F.Ê.N.I.X. */
  async function executar(id, pedido, sinal) {
    const copia = join(pasta, 'worktrees', id)
    const branch = `autodev/${id}`
    await limparCopias()
    await git(repo, 'worktree', 'add', '--detach', copia, 'HEAD')
    symlinkSync(join(repo, 'node_modules'), join(copia, 'node_modules'))
    if (sinal.aborted) return ['cancelado', 'O trabalho foi cancelado.']
    abrirEditor(copia)

    // O prazo é uma parada, não um cancelamento: o que ficou na cópia é guardado.
    // Uma noite sem limite de voltas (ADR 0040) troca o prazo pela hora de parar dela.
    const semLimite = estado.limites?.semLimite === true
    const prazoMs = semLimite && estado.limites.prazoMs > 0 ? estado.limites.prazoMs : LIMITE_MS
    let passouDoPrazo = false
    const limite = setTimeout(() => {
      passouDoPrazo = true
      controle?.abort()
    }, prazoMs)
    const rodar = (extra = {}) =>
      agente({
        pedido,
        pasta: copia,
        repo,
        abortController: controle,
        ...(semLimite && { voltas: 0 }),
        aoProgresso: (etapa, info) =>
          mudar({ etapa, ...(info && { voltas: info.voltas, limiteDeVoltas: info.limite }) }),
        ...extra,
      })
    let r
    try {
      r = await rodar()
      // 80 voltas acabaram com um item quase pronto, só faltando a documentação, e
      // tudo foi apagado. A mesma sessão, com o contexto inteiro, ganha mais uma rodada.
      if (!sinal.aborted && r.parada === 'error_max_turns' && r.sessao) {
        registrar(`[autodev] ${id}: ${PARADAS.error_max_turns}; continuando a mesma sessão para terminar`)
        mudar({ continuando: true, voltas: 0, etapa: 'chegou ao limite de voltas; continuando para terminar' })
        const antes = r.voltas ?? 0
        r = await rodar({ pedido: PEDIDO_DE_CONTINUAR, retomar: r.sessao })
        r = { ...r, voltas: antes + (r.voltas ?? 0) }
      }
    } catch (err) {
      if (!passouDoPrazo) throw err
      r = { ok: false, texto: '' }
    } finally {
      clearTimeout(limite)
    }

    if (sinal.aborted && !passouDoPrazo) return ['cancelado', 'O trabalho foi cancelado.']
    if (passouDoPrazo) r = { ...r, ok: false, parada: 'prazo' }
    const entrega = lerEntrega(r.texto, pedido)
    const parada = r.ok
      ? ''
      : r.parada === 'prazo'
        ? `passou do prazo de ${minutos(prazoMs)} minutos`
        : (PARADAS[r.parada] ?? '')
    if (!r.ok && !parada) return ['falhou', entrega.resumo || 'O agente terminou com erro, sem dizer qual.']

    await git(copia, 'add', '-A')
    const nomes = (await git(copia, 'diff', '--cached', '--name-only')).split('\n').filter(Boolean)
    if (!nomes.length) {
      return ['falhou', parada ? `O agente ${parada} sem terminar e não deixou alterações.` : entrega.resumo || 'Nenhum arquivo foi alterado.']
    }

    const { proibidos, sensiveis } = classificar(nomes)
    if (proibidos.length) {
      return ['falhou', `A alteração tocou em ${proibidos.join(', ')} e foi descartada.`]
    }
    // De noite, o sensível vai ao ar e é marcado; as travas da noite, nunca (docs/adr/0040).
    const deNoite = noite.deNoite()
    const travas = deNoite ? travasTocadas(nomes) : []
    if (travas.length) {
      return ['falhou', `Precisa de você: a alteração toca ${travas.join(', ')}, que nem o modo noturno muda. Ela foi descartada.`]
    }

    const titulo = parada ? `Incompleto: ${entrega.titulo}`.slice(0, 72) : entrega.titulo
    await git(copia, 'commit', '-m', titulo, '-m', `${entrega.resumo}\n\nPedido: ${pedido}`)
    const sha = await git(copia, 'rev-parse', 'HEAD')

    // Código sensível não roda antes de alguém ler, nem nas checagens. Vai
    // direto para a branch definitiva: não há o que testar aqui.
    // O aviso vem antes do resumo do agente: o resumo diz "pronto" e, lido
    // primeiro, faz parecer que a alteração já está na tela.
    const guardar = async (motivo, extra = {}) => {
      const final = await nomeDaBranch(entrega.branch)
      await git(repo, 'branch', final, sha)
      return ['revisao', textoDaRevisao(motivo, final, entrega.resumo), { branch: final, ...extra }]
    }
    // Trabalho pela metade não vai ao ar, mas também não se perde. De noite, nenhuma
    // branch nova nasce sozinha: o commit fica numa referência que o relatório cita.
    if (parada && deNoite) {
      await git(repo, 'update-ref', `refs/noite/${id}`, sha)
      return ['falhou', `O agente ${parada} antes de terminar; o que ele fez ficou em refs/noite/${id}.`]
    }
    if (parada) {
      return guardar(
        `O agente ${parada} antes de terminar (${r.voltas ?? 0} voltas no total). O que ele fez está ` +
          'incompleto e não passou pelas checagens.',
        { incompleto: true },
      )
    }
    if (sensiveis.length && !deNoite) {
      return guardar(`Ela toca arquivos sensíveis (${sensiveis.join(', ')}) e precisa da revisão do Ricardo.`, { sensiveis })
    }

    mudar({ fase: 'verificando', etapa: 'lint, tipos, build e partida' })
    const v = await verificar(copia)
    if (!v.ok) return ['falhou', `As checagens recusaram a alteração. ${v.motivo}`]

    if (!supervisor) return guardar('A F.Ê.N.I.X. não está rodando (npm start) para pô-la no ar.')

    await encerrarCopia()
    await git(repo, 'branch', branch, sha)
    controle = null
    mudar({ fase: 'aplicando', etapa: 'reiniciando', branch, resumo: entrega.resumo, entrega, ...(deNoite && { sensiveis }) })
    vigiarTroca()
    supervisor({
      type: 'versao:aplicar',
      id,
      sha,
      branch,
      interfaces: interfaces(),
      ...(deNoite && { noturno: true, observarMs: noite.observarMs, silencioso: noite.silencio() }),
    })
  }

  async function trabalhar(id, pedido) {
    const sinal = controle.signal
    let fim
    try {
      fim = await executar(id, pedido, sinal)
    } catch (err) {
      console.error('[autodev] falha:', err)
      fim = sinal.aborted
        ? ['cancelado', 'O trabalho foi cancelado.']
        : ['falhou', `O trabalho falhou: ${err.message}`]
    }
    if (!fim) return
    // Limpa antes de anunciar: um pedido novo não pode cruzar com esta limpeza.
    await encerrarCopia().catch((err) => console.error('[autodev] limpeza:', err.message))
    terminar(id, ...fim)
  }

  /** A branch que está no ar: é dela que o trabalho parte. Vazio num commit solto. */
  const baseAtual = () => git(repo, 'symbolic-ref', '--short', '-q', 'HEAD').catch(() => '')

  /** A base local atrás do GitHub faria o trabalho partir de código velho. */
  async function atrasada(base) {
    try {
      await exec('git', ['fetch', '-q', 'origin', base], { cwd: repo, timeout: BUSCA_MS })
      return Number(await git(repo, 'rev-list', '--count', `${base}..origin/${base}`)) > 0
    } catch {
      return false // sem rede, sem origin ou branch ainda só local: trabalha com o que tem
    }
  }

  /**
   * O que impede o trabalho de partir da versão no ar; vazio se nada impede. Vale
   * a main ou uma branch de fase, limpa. Uma alteração em teste não é base: ela
   * ainda não foi aprovada.
   */
  async function impedimento() {
    const atual = await baseAtual()
    if (!atual) return 'Estou rodando num commit solto, fora de qualquer branch. Volte a uma branch e reinicie.'
    if (atual.startsWith('autodev/')) return 'Há uma alteração em teste no ar. Aprove ou descarte antes de pedir outra.'
    if (atual !== BASE && !branchValida(atual)) {
      return `Estou rodando em ${atual}, que não é a ${BASE} nem uma branch de fase (fase-x.y/nome).`
    }
    if (await git(repo, 'status', '--porcelain', '--untracked-files=no')) {
      return 'A cópia em execução tem alterações não commitadas. Faça o commit antes.'
    }
    return ''
  }

  async function confirmar() {
    if (estado.fase !== 'proposto') return { ok: false, mensagem: 'Não há proposta para confirmar.' }
    if (Date.now() - estado.criadoEm > PROPOSTA_MS) {
      mudar({ fase: 'ocioso', id: undefined, pedido: undefined, criadoEm: undefined })
      return { ok: false, mensagem: 'A proposta expirou.' }
    }
    // Recusada aqui, a proposta acaba: ficar em 'proposto' deixava o botão
    // Confirmar na tela sem nada que ele pudesse fazer.
    const base = await baseAtual()
    const motivo = (await impedimento()) ||
      ((await atrasada(base))
        ? `A ${base} local está atrás do GitHub. Peça para pôr a ${base} no ar de novo: a Fênix traz a mais nova, e aí o trabalho parte dela.`
        : '')
    if (motivo) {
      terminar(estado.id, 'falhou', motivo)
      return { ok: false, mensagem: motivo }
    }
    controle = new AbortController()
    // A base fica no estado: é para ela que o commit vai, mesmo depois do reinício do teste.
    mudar({ fase: 'trabalhando', etapa: 'preparando a cópia de trabalho', base, inicio: Date.now() })
    void trabalhar(estado.id, estado.pedido)
    return { ok: true, mensagem: 'Trabalho iniciado. Você pode continuar usando o assistente.' }
  }

  /**
   * A conferência completa de uma branch, numa cópia à parte: é a última coisa que
   * o modo noturno faz antes de enviar a branch (docs/adr/0040).
   */
  async function conferir(ref) {
    if (EM_CURSO.has(estado.fase)) return { ok: false, motivo: 'Há um trabalho em andamento.' }
    const copia = join(pasta, 'worktrees', `conferencia-${Date.now()}`)
    try {
      await git(repo, 'worktree', 'add', '--detach', copia, ref)
      symlinkSync(join(repo, 'node_modules'), join(copia, 'node_modules'))
      return await verificar(copia)
    } catch (err) {
      return { ok: false, motivo: err.message }
    } finally {
      await git(repo, 'worktree', 'remove', '--force', copia).catch(() => {})
      rmSync(copia, { recursive: true, force: true })
    }
  }

  return {
    estado: () => estado,
    conferir,
    /** Resolve quando a limpeza da partida terminar. */
    pronto,

    /** Uma ação vinda da interface. */
    async acao(acao, { pedido, limites } = {}) {
      if (!ligado) {
        return { ok: false, mensagem: 'O autodesenvolvimento está desligado. Inicie com npm start -- --autodev.' }
      }
      if (acao === 'estado') return { ok: true, mensagem: textoDoEstado(estado) }
      if (acao === 'propor') {
        const texto = String(pedido ?? '').trim()
        if (!texto) return { ok: false, mensagem: 'Pedido vazio.' }
        if (pedidoVago(texto)) {
          const ultimo = estado.ultimoPedido ? ` O último pedido foi: ${estado.ultimoPedido}` : ''
          return { ok: false, mensagem: `Isso não descreve uma alteração. Diga o pedido completo.${ultimo}` }
        }
        if (estado.fase === 'proposto') {
          return { ok: false, mensagem: 'Já há uma proposta aguardando. Confirme ou cancele antes.' }
        }
        if (EM_CURSO.has(estado.fase)) return { ok: false, mensagem: 'Já há um trabalho em andamento.' }
        // Não adianta pedir confirmação de algo que não pode começar.
        const motivo = await impedimento()
        if (motivo) return { ok: false, mensagem: motivo }
        const id = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
        // Só a noite manda limites (sem teto de voltas); a voz do dia nunca.
        const semLimite = limites?.semLimite === true
        mudar({
          fase: 'proposto',
          id,
          pedido: texto,
          criadoEm: Date.now(),
          etapa: undefined,
          limites: semLimite ? { semLimite, prazoMs: Number(limites.prazoMs) || 0 } : undefined,
        })
        return { ok: true, mensagem: 'Proposta registrada. Falta a confirmação do Ricardo.' }
      }
      if (acao === 'confirmar') return confirmar()
      if (acao === 'cancelar') {
        if (estado.fase === 'proposto') {
          mudar({ fase: 'ocioso', id: undefined, pedido: undefined, criadoEm: undefined })
          return { ok: true, mensagem: 'Proposta descartada.' }
        }
        if (controle) {
          controle.abort()
          return { ok: true, mensagem: 'Cancelando.' }
        }
        return { ok: false, mensagem: 'Não há nada para cancelar.' }
      }
      if (acao === 'pull_request') {
        if (!abrirPr) {
          return {
            ok: false,
            mensagem:
              'Não abri o pull request, e nada foi enviado: o Apolo está rodando sem permissão de escrita. ' +
              'Para eu abrir, ele precisa reiniciar com "npm start -- --writes". Não há outro caminho, de propósito.',
          }
        }
        const r = estado.resultado
        if (estado.fase === 'testando') {
          return {
            ok: false,
            mensagem:
              'Há uma alteração em teste no ar, ainda sem commit. Aprove ("aprovar") para ela entrar na ' +
              'branch, ou descarte ("reverter"); depois o pull request leva tudo.',
          }
        }
        if (estado.fase !== 'ocioso') {
          return { ok: false, mensagem: 'O autodesenvolvimento está trabalhando agora; abro o pull request quando ele terminar.' }
        }
        // Uma alteração do autodev aprovada e ainda sem PR: vai a branch dela.
        if (r?.tipo === 'aprovado' && r.branch && !r.pr) {
          const pr = await abrirPr({ title: r.titulo || r.branch, branch: r.branch })
          if (pr.ok) mudar({ resultado: { ...r, pr: pr.texto.match(/https:\/\/\S+/)?.[0]?.replace(/\.$/, '') ?? 'aberto' } })
          return { ok: pr.ok, mensagem: pr.texto }
        }
        // O caso comum (03/12/2026): "abre o PR desta branch". Vale para a branch que está
        // no ar, venha de onde vier o trabalho; se o PR já existir, ele recebe os commits novos.
        const pr = await abrirPr({})
        return { ok: pr.ok, mensagem: pr.texto }
      }
      if (acao === 'aprovar') {
        if (estado.fase !== 'testando') return { ok: false, mensagem: 'Não há alteração em teste.' }
        // Partiu de uma branch de fase: o commit entra nela. Partiu da main: nasce
        // uma branch nova, porque a main só recebe trabalho por pull request.
        const naBase = estado.base && estado.base !== BASE && branchValida(estado.base)
        const branch = naBase ? estado.base : await nomeDaBranch(estado.entrega.branch)
        mudar({ fase: 'aplicando', etapa: `commit em ${branch}`, resultado: undefined })
        vigiarTroca()
        supervisor({ type: 'versao:aprovar', id: estado.id, branch })
        return {
          ok: true,
          mensagem: naBase ? `Fazendo o commit na ${branch}, que continua no ar.` : `Criando a branch ${branch} com este commit; ela continua no ar.`,
        }
      }
      if (acao === 'reverter') {
        if (!supervisor) return { ok: false, mensagem: 'Reverter exige a Fênix (npm start).' }
        if (estado.fase !== 'testando') {
          return { ok: false, mensagem: EM_CURSO.has(estado.fase) ? 'Há um trabalho em andamento.' : 'Já estou na versão segura.' }
        }
        mudar({ fase: 'aplicando', etapa: 'voltando à versão segura', resultado: undefined })
        vigiarTroca()
        supervisor({ type: 'versao:reverter', id: estado.id })
        return { ok: true, mensagem: 'Voltando à versão segura.' }
      }
      return { ok: false, mensagem: `Ação desconhecida: ${acao}.` }
    },

    /**
     * O primeiro estado da Fênix depois de conectar. Se ela não tem nada em troca
     * nem em teste, o que estava aqui acabou sem aviso (um rollback manual).
     */
    sincronizar(versao) {
      if (!versao || versao.troca) return
      if (estado.fase !== 'aplicando' && estado.fase !== 'testando') return
      clearTimeout(esperaTroca)
      terminar(estado.id, 'revertido', 'A alteração em teste não está mais no ar; a versão segura voltou.')
    },

    /** O resultado de uma troca, vindo da F.Ê.N.I.X. */
    resultado({ id, tipo, mensagem, branch, versao }) {
      clearTimeout(esperaTroca)
      if (tipo === 'em_teste') {
        mudar({ fase: 'testando', etapa: 'aguardando sua avaliação', testeDesde: Date.now() })
        return
      }
      // Recusou com a alteração ainda no ar: ela continua em teste.
      if (tipo === 'recusado' && versao?.troca === 'testando') {
        mudar({ fase: 'testando', etapa: 'aguardando sua avaliação', resultado: { id, tipo, mensagem } })
        return
      }
      const { resumo } = estado
      const texto = tipo === 'aprovado' && resumo ? `${resumo} ${mensagem}` : mensagem
      mudar({ resumo: undefined, branch: undefined })
      // O título do commit vai junto: é o título do pull request, se ele pedir.
      terminar(id, tipo, texto, branch ? { branch, titulo: estado.entrega?.titulo } : {})
    },
  }
}
