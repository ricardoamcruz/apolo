/**
 * Engenharia do caos na voz (docs/adr/0042): falhas de propósito, e a prova de que a
 * voz volta sozinha e em pouco tempo. Simula a política da página (escolha de modelo,
 * prazo de confirmação e espera entre tentativas) contra um Google que trava.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { caosDaVoz } from '../bridge/realtime.mjs'
import {
  CONFIRMACAO_MS,
  criarEscolhaDeModelo,
  esperaDeReligar,
  sorteioDoCaos,
} from '../src/lib/voz/surdez.ts'

/**
 * Quanto tempo a página leva para ter voz, se `trava(modelo, t)` diz quais modelos
 * estão travados no instante t. `chamados` são os instantes em que o Ricardo chama
 * pelo nome, que recomeçam a contagem da espera como no App.tsx.
 */
function tempoAteAVoz({ modelos, trava, chamados = [], limite = 30 * 60_000 }) {
  let t = 0
  const escolha = criarEscolhaDeModelo(() => t)
  let tentativa = 0
  while (t < limite) {
    const reserva = escolha.proximo()
    if (!trava(reserva, t)) {
      escolha.funcionou(reserva)
      return t + 800
    }
    t += CONFIRMACAO_MS
    escolha.falhou(reserva, modelos)
    // Um chamado no meio recomeça a espera (religarVoz(0)).
    const chamou = chamados.some((c) => c <= t && c > t - CONFIRMACAO_MS)
    tentativa = chamou ? 0 : tentativa + 1
    t += esperaDeReligar(tentativa)
  }
  return Infinity
}

test('o principal travado: a voz volta pela reserva em segundos, mesmo com ele chamando', () => {
  const ms = tempoAteAVoz({
    modelos: 2,
    trava: (m) => m === 0,
    // Ele chama "Apolo" a cada 5 s: antes, cada chamado voltava ao modelo travado.
    chamados: Array.from({ length: 200 }, (_, i) => i * 5000),
  })
  assert.ok(ms < 15_000, `levou ${ms} ms`)
})

test('a reserva travada também: volta ao principal assim que ele se recupera', () => {
  // Os dois travados por 3 minutos (episódio de rede), depois tudo bem.
  const ms = tempoAteAVoz({ modelos: 2, trava: (_m, t) => t < 180_000 })
  assert.ok(ms >= 180_000 && ms < 180_000 + 40_000, `levou ${ms} ms`)
})

test('caos sorteado: 30% das conexões sabotadas, e 95% das vezes a voz volta em menos de 25 s', () => {
  let semente = 42
  const sorteio = () => ((semente = (semente * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)
  for (const [chance, p95Maximo, piorMaximo] of [[0.3, 25_000, 5 * 60_000], [0.5, 70_000, 15 * 60_000]]) {
    const tempos = []
    for (let rodada = 0; rodada < 2000; rodada++) {
      tempos.push(tempoAteAVoz({ modelos: 2, trava: () => sorteioDoCaos(chance, sorteio) !== null }))
    }
    tempos.sort((a, b) => a - b)
    const p95 = tempos[Math.floor(tempos.length * 0.95)]
    assert.ok(p95 < p95Maximo, `caos ${chance}: p95 de ${p95} ms`)
    assert.ok(tempos.at(-1) < piorMaximo, `caos ${chance}: a pior levou ${tempos.at(-1)} ms`)
  }
})

test('o sorteio do caos: desligado nunca sabota; ligado, só as falhas já vistas', () => {
  assert.equal(sorteioDoCaos(0), null)
  assert.equal(sorteioDoCaos(undefined), null)
  assert.equal(sorteioDoCaos(0.3, () => 0.5), null)
  const vistos = new Set()
  for (let i = 0; i < 100; i++) {
    const x = [0.1, i / 100]
    vistos.add(sorteioDoCaos(1, () => x.shift()))
  }
  assert.deepEqual([...vistos].sort(), ['chave', 'queda', 'trava'])
})

test('APOLO_CAOS: desligado por padrão, entre 0 e 1 quando ligado', () => {
  assert.deepEqual(caosDaVoz(''), {})
  assert.deepEqual(caosDaVoz('0'), {})
  assert.deepEqual(caosDaVoz('abc'), {})
  assert.deepEqual(caosDaVoz('0.3'), { caos: 0.3 })
  assert.deepEqual(caosDaVoz('7'), { caos: 1 })
})
