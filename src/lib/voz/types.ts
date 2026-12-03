/** Tipos comuns aos provedores de voz em tempo real (OpenAI e Gemini). */

export type ToolResult = {
  /** Texto devolvido ao modelo como resultado da ferramenta. */
  output: string
  /** Imagem (data URL) anexada à conversa para o modelo ver. */
  image?: string
  /** Não pedir uma nova resposta depois (ex.: ao dormir). */
  silent?: boolean
  /** Descarta o que o modelo ainda disser nesta vez (ex.: fala que não era para ele). */
  descartar?: boolean
}

export type RealtimeHandlers = {
  /** A pessoa começou a falar (já interrompe a fala dele, se houver). */
  onSpeechStart: () => void
  /** A pessoa parou de falar; a resposta está sendo gerada. */
  onSpeechStop: () => void
  /** Transcrição parcial do que a pessoa está dizendo. */
  onUserPartial: (text: string) => void
  /** Transcrição final de uma fala da pessoa. */
  onUserText: (text: string) => void
  /** Começou uma resposta nova (primeiro trecho do texto dela). */
  onAssistantStart: () => void
  onAssistantDelta: (delta: string) => void
  /** O áudio dele começou / terminou de tocar. */
  onSpeakingStart: () => void
  onSpeakingStop: () => void
  onToolCall: (name: string, args: Record<string, unknown>) => Promise<ToolResult>
  onError: (message: string) => void
  /** A sessão acabou (expirou, caiu ou foi encerrada). */
  onClosed: () => void
  /** O microfone está captando fala agora, a cada bloco. */
  onFalando?: () => void
  /** Uma fala subiu sem retorno, e a voz está sendo religada: a conversa não pode fechar. */
  onSemRetorno?: (seguidas: number) => void
  /**
   * O provedor não ouve o microfone, e acabaram os remédios (docs/adr/0035). Devolver
   * true é assumir a fala por outro caminho, com `prompt`. `false` em `surda`: voltou.
   */
  onSurdez?: (surda: boolean) => boolean
}

export type RealtimeSession = {
  /** Liga ou desliga o microfone sem encerrar a sessão. */
  setMicOn: (on: boolean) => void
  /** Interrompe o que ele estiver falando agora. */
  interrupt: () => void
  /** Ouve sem deixar nada dele tocar, até desligar. Só o Gemini tem. */
  silenciar?: (on: boolean) => void
  /** Pede uma resposta com uma instrução pontual (ex.: cumprimentar). */
  prompt: (instructions: string) => void
  /** Nível 0..1 da voz dele, para o reator pulsar junto. */
  level: () => number
  /** Nível 0..1 do microfone: o quanto ele está captando de você agora. */
  nivelDoMic?: () => number
  /** Destrava o áudio dentro de um toque, para quem exige gesto (iOS). */
  retomar?: () => void
  close: () => void
  readonly model: string
}

/** Estado exposto para o painel de diagnóstico (tecla D). */
export const diag = {
  state: 'desligado',
  provider: '',
  model: '',
  micOn: false,
  speaking: false,
  lastEvent: '',
  lastHeard: '',
  lastError: '',
  responses: 0,
  tools: 0,
  connectedAt: 0,
}
;(globalThis as Record<string, unknown>).__rt = diag

/**
 * Os passos da conexão de voz. Eles acontecem só no navegador; no PC vão também
 * para o log da ponte, onde dá para ver por que a voz não ligou.
 */
let destinoDoLog: ((texto: string) => void) | null = null
export function registrarDestinoDaVoz(fn: (texto: string) => void) {
  destinoDoLog = fn
}
export function logVoz(texto: string) {
  console.info('[voz]', texto)
  destinoDoLog?.(texto)
}

/** O que a ponte devolve em POST /realtime/sessao. */
export type SessionGrant =
  | { provider: 'openai'; value: string; model: string }
  | { provider: 'gemini'; token: string; model: string; setup: Record<string, unknown>; /** Quantos modelos há, com as reservas. */ modelos?: number; /** Chance de sabotar a conexão (docs/adr/0042). */ caos?: number }
