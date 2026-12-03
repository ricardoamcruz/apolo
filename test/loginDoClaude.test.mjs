// A falha de login do Claude é reconhecida sem depender do agente que está fora.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PARADA_DO_LOGIN, TEXTO_DO_LOGIN, falhaDeLogin } from '../bridge/loginDoClaude.mjs'

test('reconhece a marca do SDK na mensagem do assistente', () => {
  assert.equal(falhaDeLogin({ type: 'assistant', error: 'authentication_failed', message: { content: [] } }), true)
  assert.equal(falhaDeLogin({ type: 'assistant', message: { error: 'authentication_failed' } }), true)
})

test('reconhece o texto cru do resultado e das exceções', () => {
  assert.equal(falhaDeLogin({ type: 'result', subtype: 'success', is_error: true, result: 'Invalid API key · Please run /login' }), true)
  assert.equal(falhaDeLogin({ type: 'result', subtype: 'error_during_execution', errors: ['OAuth token has expired.'] }), true)
  assert.equal(falhaDeLogin(new Error('API Error: 401 {"type":"authentication_error"}')), true)
})

test('não confunde o resto com falha de login', () => {
  assert.equal(falhaDeLogin({ type: 'result', subtype: 'success', is_error: false, result: 'Pronto: 401 linhas.' }), false)
  assert.equal(falhaDeLogin({ type: 'result', subtype: 'error_max_budget_usd' }), false)
  assert.equal(falhaDeLogin(new Error('Claude Code process exited with code 1')), false)
  assert.equal(falhaDeLogin(null), false)
})

test('as frases dizem onde é o login e como refazer, sem código nem caminho', () => {
  for (const t of [TEXTO_DO_LOGIN, PARADA_DO_LOGIN]) {
    assert.match(t, /login do Claude Code neste Mac/)
    assert.match(t, /\/login/)
    assert.match(t, /CLAUDE_CODE_OAUTH_TOKEN/)
  }
})
