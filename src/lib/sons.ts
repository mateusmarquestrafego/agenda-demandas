/**
 * Sons sintetizados com Web Audio — sem arquivos, sem custo, carregam na hora.
 * Cada interação tem uma "assinatura" sonora curta e suave.
 */
export type Som =
  | 'criar' | 'concluir' | 'reabrir' | 'excluir' | 'desfazer' | 'navegar' | 'filtro'
  | 'abrir' | 'salvar' | 'fechar' | 'pegar' | 'soltar' | 'alerta' | 'insistente'
  | 'adiar' | 'erro' | 'sucesso' | 'dia-zerado' | 'toque' | 'subtarefa'

const CHAVE = 'fluxo:som'
interface Config { ligado: boolean; volume: number }
let cfg: Config = (() => {
  try { return { ligado: true, volume: 0.6, ...JSON.parse(localStorage.getItem(CHAVE) ?? '{}') } }
  catch { return { ligado: true, volume: 0.6 } }
})()

export const configSom = () => cfg
export function definirSom(c: Partial<Config>) {
  cfg = { ...cfg, ...c }
  localStorage.setItem(CHAVE, JSON.stringify(cfg))
}

let ctx: AudioContext | null = null
let mestre: GainNode | null = null
function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as any).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    const comp = ctx.createDynamicsCompressor()
    mestre = ctx.createGain()
    mestre.connect(comp).connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
  mestre!.gain.value = cfg.volume * 0.5
  return ctx
}
// navegadores só liberam áudio depois do primeiro toque/clique
addEventListener('pointerdown', () => audio(), { once: true, capture: true })
addEventListener('keydown', () => audio(), { once: true, capture: true })

interface Nota {
  f: number          // frequência inicial (Hz)
  f2?: number        // frequência final (glissando)
  t?: number         // início relativo (s)
  d?: number         // duração (s)
  tipo?: OscillatorType
  v?: number         // volume 0..1
  ataque?: number
}

function tocar(notas: Nota[]) {
  const c = audio()
  if (!c || !mestre) return
  const agora = c.currentTime + 0.01
  for (const n of notas) {
    const ini = agora + (n.t ?? 0)
    const dur = n.d ?? 0.15
    const o = c.createOscillator()
    const g = c.createGain()
    o.type = n.tipo ?? 'sine'
    o.frequency.setValueAtTime(n.f, ini)
    if (n.f2) o.frequency.exponentialRampToValueAtTime(n.f2, ini + dur)
    const v = n.v ?? 0.5
    g.gain.setValueAtTime(0.0001, ini)
    g.gain.exponentialRampToValueAtTime(v, ini + (n.ataque ?? 0.008))
    g.gain.exponentialRampToValueAtTime(0.0001, ini + dur)
    o.connect(g).connect(mestre)
    o.start(ini)
    o.stop(ini + dur + 0.05)
  }
}

function ruido(dur: number, de: number, ate: number, v = 0.25, t = 0) {
  const c = audio()
  if (!c || !mestre) return
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate)
  const dados = buf.getChannelData(0)
  for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const filtro = c.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.Q.value = 1.2
  const ini = c.currentTime + 0.01 + t
  filtro.frequency.setValueAtTime(de, ini)
  filtro.frequency.exponentialRampToValueAtTime(ate, ini + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, ini)
  g.gain.exponentialRampToValueAtTime(v, ini + dur * 0.2)
  g.gain.exponentialRampToValueAtTime(0.0001, ini + dur)
  src.connect(filtro).connect(g).connect(mestre)
  src.start(ini)
}

// Escala pentatônica (sempre soa agradável)
const DO5 = 523.25, MI5 = 659.25, SOL5 = 783.99, LA5 = 880, DO6 = 1046.5, MI6 = 1318.5, SOL6 = 1568

const SONS: Record<Som, () => void> = {
  // "pop" ascendente
  criar: () => tocar([
    { f: 420, f2: 900, d: 0.09, tipo: 'sine', v: 0.45 },
    { f: SOL5, t: 0.07, d: 0.18, tipo: 'triangle', v: 0.25 },
  ]),
  // arpejo brilhante
  concluir: () => tocar([
    { f: DO6, d: 0.18, tipo: 'triangle', v: 0.35 },
    { f: MI6, t: 0.07, d: 0.2, tipo: 'triangle', v: 0.32 },
    { f: SOL6, t: 0.14, d: 0.35, tipo: 'sine', v: 0.3 },
  ]),
  reabrir: () => tocar([{ f: SOL5, f2: DO5, d: 0.16, tipo: 'triangle', v: 0.3 }]),
  // "whoosh" descendo
  excluir: () => { ruido(0.28, 3000, 300, 0.3); tocar([{ f: 300, f2: 90, d: 0.22, tipo: 'sine', v: 0.25 }]) },
  desfazer: () => { ruido(0.22, 300, 2500, 0.2); tocar([{ f: 300, f2: 700, d: 0.18, v: 0.25 }]) },
  // tique discreto
  navegar: () => tocar([{ f: 1800, f2: 1200, d: 0.035, tipo: 'sine', v: 0.18 }]),
  toque: () => tocar([{ f: 1400, d: 0.03, tipo: 'sine', v: 0.12 }]),
  filtro: () => tocar([{ f: 700, f2: 1100, d: 0.06, tipo: 'triangle', v: 0.2 }]),
  abrir: () => { ruido(0.16, 600, 2400, 0.12); tocar([{ f: 500, f2: 800, d: 0.1, v: 0.18 }]) },
  fechar: () => { ruido(0.14, 2400, 600, 0.1) },
  salvar: () => tocar([
    { f: MI5, d: 0.1, tipo: 'triangle', v: 0.3 },
    { f: LA5, t: 0.06, d: 0.18, tipo: 'triangle', v: 0.28 },
  ]),
  subtarefa: () => tocar([{ f: LA5, f2: DO6, d: 0.08, tipo: 'triangle', v: 0.22 }]),
  // arrastar e soltar
  pegar: () => tocar([{ f: 300, f2: 520, d: 0.07, tipo: 'sine', v: 0.25 }]),
  soltar: () => tocar([
    { f: 180, f2: 90, d: 0.12, tipo: 'sine', v: 0.45 },
    { f: 1200, d: 0.04, tipo: 'triangle', v: 0.1 },
  ]),
  // sino suave
  alerta: () => tocar([
    { f: LA5, d: 0.9, tipo: 'sine', v: 0.4, ataque: 0.005 },
    { f: LA5 * 2.01, d: 0.6, tipo: 'sine', v: 0.12 },
    { f: MI6, t: 0.22, d: 1, tipo: 'sine', v: 0.32 },
    { f: MI6 * 2.01, t: 0.22, d: 0.5, tipo: 'sine', v: 0.08 },
  ]),
  // urgente: três toques duplos
  insistente: () => tocar([0, 0.32, 0.64].flatMap((t) => [
    { f: 1046.5, t, d: 0.12, tipo: 'square' as const, v: 0.18 },
    { f: 1318.5, t: t + 0.13, d: 0.14, tipo: 'square' as const, v: 0.18 },
  ])),
  // "soneca" descendente
  adiar: () => tocar([
    { f: SOL5, d: 0.14, tipo: 'sine', v: 0.3 },
    { f: MI5, t: 0.12, d: 0.14, tipo: 'sine', v: 0.28 },
    { f: DO5, t: 0.24, d: 0.3, tipo: 'sine', v: 0.25 },
  ]),
  erro: () => tocar([
    { f: 220, d: 0.14, tipo: 'sawtooth', v: 0.15 },
    { f: 180, t: 0.15, d: 0.22, tipo: 'sawtooth', v: 0.15 },
  ]),
  sucesso: () => tocar([
    { f: DO5, d: 0.12, tipo: 'triangle', v: 0.28 },
    { f: SOL5, t: 0.09, d: 0.25, tipo: 'triangle', v: 0.28 },
  ]),
  // fanfarra para quando zera o dia
  'dia-zerado': () => tocar([
    { f: DO5, d: 0.15, tipo: 'triangle', v: 0.3 },
    { f: MI5, t: 0.12, d: 0.15, tipo: 'triangle', v: 0.3 },
    { f: SOL5, t: 0.24, d: 0.15, tipo: 'triangle', v: 0.3 },
    { f: DO6, t: 0.36, d: 0.5, tipo: 'triangle', v: 0.32 },
    { f: MI6, t: 0.36, d: 0.5, tipo: 'sine', v: 0.18 },
    { f: SOL6, t: 0.48, d: 0.6, tipo: 'sine', v: 0.15 },
  ]),
}

let ultimo: Record<string, number> = {}
export function som(s: Som) {
  if (!cfg.ligado) return
  const agora = performance.now()
  if (agora - (ultimo[s] ?? 0) < 60) return // evita sobreposição em rajadas
  ultimo[s] = agora
  try { SONS[s]() } catch { /* áudio indisponível */ }
}

export const LISTA_SONS: { s: Som; nome: string }[] = [
  { s: 'criar', nome: 'Criar' }, { s: 'concluir', nome: 'Concluir' }, { s: 'dia-zerado', nome: 'Dia zerado' },
  { s: 'excluir', nome: 'Excluir' }, { s: 'soltar', nome: 'Soltar' }, { s: 'alerta', nome: 'Lembrete' },
  { s: 'insistente', nome: 'Insistente' }, { s: 'adiar', nome: 'Adiar' },
]
