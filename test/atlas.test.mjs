/**
 * Testes do A.T.L.A.S. (ADR 0034): o decodificador dos blocos vetoriais, a terceira
 * cor e a frase que libera a localização.
 *
 * O bloco de teste é um bloco real do OpenFreeMap (14/6127/9306, Ilhabela, SP):
 * © colaboradores do OpenStreetMap (ODbL), esquema OpenMapTiles.
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { aneisDoContorno, anelDoRaio, distanciaEmMetros, pontosDaLinha, processarBloco } from '../extensoes/atlas/interface.js'
import { contrastante, terceira } from '../src/lib/cor.ts'
import { pedeLocalizacao } from '../src/lib/comandos.ts'

const R_TERRA = 6371008.8
const BLOCO = { z: 14, x: 6127, y: 9306 }

function pedido({ z, x, y }) {
  const n = 2 ** z
  const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / n)))
  const lon = ((x + 0.5) / n) * 2 * Math.PI - Math.PI
  const A = [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]
  const E = [Math.cos(lon), 0, -Math.sin(lon)]
  const N = [-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)]
  return { z, x, y, ancora: A, base: [...E, ...N, ...A] }
}
const bloco = () => {
  const b = readFileSync(new URL('./fixtures/atlas-14-6127-9306.pbf', import.meta.url))
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
}
const contar = (cls) => cls.reduce((a, c) => ((a[c] = (a[c] ?? 0) + 1), a), {})

test('um bloco real vira pontos de rua, de água e de parque, e os nomes dos lugares', () => {
  const r = processarBloco(bloco(), pedido(BLOCO))
  const classes = contar([...r.cls])
  assert.ok(r.cls.length > 500, `só ${r.cls.length} pontos`)
  assert.ok(classes[2] > 0 && classes[4] > 0, 'vias secundárias e ruas')
  assert.ok(classes[6] > 0, 'a costa (água)')
  assert.ok(classes[8] > 0, 'parque')
  assert.equal(r.pos.length, r.cls.length * 3)
  assert.equal(r.seed.length, r.cls.length)
  assert.deepEqual(r.lugares.map((l) => l.nome).sort(), ['Centro', 'Vila'])
  for (const l of r.lugares) assert.ok(Math.abs(l.lat + 23.78) < 0.02 && Math.abs(l.lon + 45.36) < 0.02, `${l.nome} fora de Ilhabela`)
})

test('os pontos ficam dentro do bloco, no plano da âncora, com precisão de metro', () => {
  const r = processarBloco(bloco(), pedido(BLOCO))
  // O bloco 14 tem uns 2,24 km de lado nesta latitude: nada passa de metade, com folga.
  let maior = 0
  let maiorAltura = 0
  for (let k = 0; k < r.pos.length; k += 3) {
    maior = Math.max(maior, Math.abs(r.pos[k]) * R_TERRA, Math.abs(r.pos[k + 1]) * R_TERRA)
    maiorAltura = Math.max(maiorAltura, Math.abs(r.pos[k + 2]) * R_TERRA)
  }
  assert.ok(maior < 1150, `ponto a ${Math.round(maior)} m do centro`)
  assert.ok(maior > 900, 'os pontos cobrem o bloco')
  // A curvatura da Terra a 1,1 km do centro é de uns 10 cm: o plano é a esfera.
  assert.ok(maiorAltura < 1, `curvatura de ${maiorAltura} m`)
})

test('de longe (antes do zoom 13), as ruas de bairro ficam de fora', () => {
  const longe = contar([...processarBloco(bloco(), { ...pedido(BLOCO), z: 12 }).cls])
  assert.equal(longe[4] ?? 0, 0)
  assert.equal(longe[5] ?? 0, 0)
  assert.ok(longe[2] > 0, 'as vias maiores continuam')
})

test('a terceira cor fica longe das outras duas e lê sobre o fundo escuro', () => {
  const matiz = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    const max = Math.max(r, g, b)
    const d = max - Math.min(r, g, b)
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    return h * 60
  }
  const distancia = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b))
  for (const ui of ['#00e5ff', '#3ef2a8', '#ffd23c', '#c9a2ff', '#ff4d4d']) {
    const t = terceira(ui)
    assert.match(t, /^#[0-9a-f]{6}$/)
    assert.ok(distancia(matiz(t), matiz(ui)) >= 120, `${t} perto demais de ${ui}`)
    assert.ok(distancia(matiz(t), matiz(contrastante(ui))) >= 45, `${t} perto demais do marcador`)
  }
  // O exemplo dele: interface azul, marcador vermelho, localização amarela.
  const amarelo = matiz(terceira('#00e5ff'))
  assert.ok(amarelo > 40 && amarelo < 70, `matiz ${amarelo}`)
})

test('a localização só é liberada quando ele pede a dele', () => {
  for (const fala of ['Apolo, onde eu estou?', 'onde estou agora', 'me mostra no mapa', 'marca a minha localização', 'cadê a minha posição no mapa']) {
    assert.ok(pedeLocalizacao(fala), fala)
  }
  for (const fala of ['marque São Paulo', 'onde fica Tóquio?', 'mostre as cafeterias de Pinheiros', 'feche o mapa']) {
    assert.ok(!pedeLocalizacao(fala), fala)
  }
})

/* Os contornos do "destacar" (03/12/2026), trazidos da fase-3.7 com o código. */

test('uma linha vira pontos equidistantes, com o quanto já se andou em cada um', () => {
  // Uns 111 km em linha reta pelo meridiano, do equador ao norte.
  const { pos, t, metros } = pontosDaLinha([[0, 0], [0, 1]], { passoM: 1000, altura: 0 })
  assert.ok(Math.abs(metros - 111_195) < 300, `${metros} m`)
  assert.equal(pos.length, t.length * 3)
  assert.ok(t.length > 110 && t.length < 115, `${t.length} pontos`)
  assert.equal(t[0], 0)
  assert.equal(t.at(-1), 1)
  for (let i = 1; i < t.length; i++) assert.ok(t[i] > t[i - 1], 'o andado só cresce')
  // Todo ponto fica na esfera de raio 1, e o último é o destino.
  for (let k = 0; k < pos.length; k += 3) {
    assert.ok(Math.abs(Math.hypot(pos[k], pos[k + 1], pos[k + 2]) - 1) < 1e-6, 'fora da esfera')
  }
  assert.ok(Math.abs(pos.at(-2) - Math.sin(Math.PI / 180)) < 1e-6, 'a última ponta é o destino')
})

test('o passo sai do tamanho da rota: 3 km e 3.000 km custam o mesmo na placa', () => {
  const curta = pontosDaLinha([[-46.63, -23.55], [-46.6, -23.52]], { alvoDePontos: 500 })
  const longa = pontosDaLinha([[-46.63, -23.55], [-38.5, -3.73]], { alvoDePontos: 500 })
  // Na rota curta vale o passo mínimo (12 m), e é ele que decide; na longa, o alvo.
  for (const r of [curta, longa]) assert.ok(r.t.length > 300 && r.t.length < 620, `${r.t.length} pontos`)
  assert.ok(longa.metros > 2_000_000 && curta.metros < 10_000)
  // Uma linha sem dois pontos válidos não desenha nada, e não quebra.
  assert.deepEqual(pontosDaLinha([[0, 0]]).t, [])
  assert.deepEqual(pontosDaLinha(null).t, [])
  assert.deepEqual(pontosDaLinha([[0, 0], [0, 0]]).t, [])
})

test('a linha que cruza o antimeridiano vai pelo caminho curto', () => {
  const { pos, metros } = pontosDaLinha([[179, 0], [-179, 0]], { passoM: 50_000, altura: 0 })
  assert.ok(Math.abs(metros - 222_390) < 1000, `${metros} m`)
  // Nenhum ponto cai do outro lado do mundo (x negativo é o meridiano de Greenwich).
  for (let k = 0; k < pos.length; k += 3) assert.ok(pos[k + 2] < -0.99, 'deu a volta no globo')
})

test('o anel do raio fica à distância pedida do centro, e fecha', () => {
  const anel = anelDoRaio(-23.55, -46.63, 5, 60)
  assert.equal(anel.length, 61)
  for (const [lon, lat] of anel) {
    const d = distanciaEmMetros(-23.55, -46.63, lat, lon)
    assert.ok(Math.abs(d - 5000) < 20, `${Math.round(d)} m do centro`)
  }
  assert.ok(Math.abs(anel[0][0] - anel.at(-1)[0]) < 1e-6, 'o anel fecha')
})

test('o contorno do Nominatim vira anéis, do maior ao menor, sem as ilhas minúsculas', () => {
  const quadrado = (cx, cy, r) => [
    [cx - r, cy - r],
    [cx + r, cy - r],
    [cx + r, cy + r],
    [cx - r, cy + r],
    [cx - r, cy - r],
  ]
  const aneis = aneisDoContorno({
    type: 'MultiPolygon',
    coordinates: [[quadrado(0, 0, 0.001)], [quadrado(10, 10, 2)], [quadrado(20, 20, 0.5)]],
  })
  assert.equal(aneis.length, 2, 'a ilha mil vezes menor fica de fora')
  assert.ok(Math.abs(aneis[0][0][0] - 8) < 1e-9, 'o maior vem primeiro')
  assert.deepEqual(aneisDoContorno(null), [])
  assert.deepEqual(aneisDoContorno({ type: 'Point', coordinates: [1, 2] }), [])
  assert.equal(aneisDoContorno({ type: 'Polygon', coordinates: [quadrado(0, 0, 1)] }).length, 1)
})
