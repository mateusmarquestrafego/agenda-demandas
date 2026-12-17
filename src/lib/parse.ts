import { addDays, addMinutes, setHours, setMinutes, startOfDay } from 'date-fns'
import type { Area, Prioridade } from './types'

export interface Interpretado {
  titulo: string
  area: Area | null
  prioridade: Prioridade | null
  importante: boolean
  insistente: boolean
  projeto: string | null
  data: Date | null
  temHora: boolean
  /** `até 18h` = prazo final, não um bloco na agenda */
  ehPrazo: boolean
  /** lembretes pedidos na frase, em minutos antes (0 = na hora). Ex.: "avisar 3 dias antes, 1 dia antes" */
  avisos: number[]
}

const DIAS: Record<string, number> = {
  domingo: 0, segunda: 1, terca: 2, 'terça': 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6, 'sábado': 6,
}
const W = '(?<![\\p{L}\\d])' // início de palavra (unicode)
const E = '(?![\\p{L}\\d])' // fim de palavra

function tirar(texto: string, re: RegExp): [string, RegExpExecArray | null] {
  const m = re.exec(texto)
  if (!m) return [texto, null]
  return [texto.slice(0, m.index) + ' ' + texto.slice(m.index + m[0].length), m]
}

const UNIDADE: [RegExp, number][] = [[/^min/i, 1], [/^h/i, 60], [/^dia/i, 1440], [/^semana/i, 10080]]
const PALAVRA_NUM: Record<string, number> = { um: 1, uma: 1, dois: 2, duas: 2, 'três': 3, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7 }

/** "3 dias antes, 2 e 1 dia antes, 30 min antes e na hora" -> [4320, 2880, 1440, 30, 0] */
function lerAvisos(txt: string): number[] {
  const out = new Set<number>()
  if (/na\s+hora|no\s+hor[áa]rio|no\s+dia/i.test(txt)) out.add(0)
  const toks = [...txt.matchAll(/(\d+|um|uma|dois|duas|tr[êe]s|quatro|cinco|seis|sete)(?:\s*(min(?:utos?)?|h(?:oras?)?|dias?|semanas?))?(?![\p{L}\d])/giu)]
  let pendentes: number[] = []
  for (const k of toks) {
    const n = /^\d+$/.test(k[1]) ? Number(k[1]) : PALAVRA_NUM[k[1].toLowerCase()]
    if (!k[2]) { pendentes.push(n); continue }
    const fator = UNIDADE.find(([re]) => re.test(k[2]))![1]
    for (const p of [...pendentes, n]) out.add(p * fator)
    pendentes = []
  }
  return [...out].filter((x) => x >= 0 && x <= 60 * 24 * 60).sort((a, b) => b - a)
}

/**
 * Entende frases como:
 *  "Enviar relatório sexta 14h #trabalho !alta"
 *  "Dentista amanhã às 9:30 #pessoal !!"   (!! = alerta insistente)
 *  "Pagar boleto dia 20 *"                 (* = importante)
 *  "Ligar pro cliente daqui a 2 horas"
 */
export function interpretar(entrada: string, agora = new Date()): Interpretado {
  let t = ` ${entrada} `
  let m: RegExpExecArray | null
  const r: Interpretado = {
    titulo: '', area: null, prioridade: null, importante: false, insistente: false,
    projeto: null, data: null, temHora: false, ehPrazo: false, avisos: [],
  }

  // insistente: !!
  ;[t, m] = tirar(t, /(^|\s)!!(?=\s)/u)
  if (m) r.insistente = true

  // prioridade
  ;[t, m] = tirar(t, new RegExp(`(^|\\s)!(1|2|3|4|urgente|alta|m[eé]dia|baixa)${E}`, 'iu'))
  if (m) {
    const v = m[2].toLowerCase()
    r.prioridade = (({ urgente: 1, alta: 2, media: 3, 'média': 3, baixa: 4 } as Record<string, Prioridade>)[v] ?? (Number(v) as Prioridade))
  }

  // importante: * isolado
  ;[t, m] = tirar(t, /(^|\s)\*(?=\s)/u)
  if (m) r.importante = true

  // #tags → área ou projeto
  const tags = [...t.matchAll(/(^|\s)#([\p{L}\d_-]+)/gu)]
  for (const tg of tags) {
    const nome = tg[2].toLowerCase()
    if (['trabalho', 'profissional', 'work', 'job', 'empresa'].includes(nome)) r.area = 'profissional'
    else if (['pessoal', 'casa', 'eu', 'vida'].includes(nome)) r.area = 'pessoal'
    else r.projeto = tg[2]
  }
  t = t.replace(/(^|\s)#[\p{L}\d_-]+/gu, ' ')

  // pedidos de aviso: "avisar 3 dias antes, 2 dias antes e 1 dia antes", "lembrar 1h antes e na hora"
  ;[t, m] = tirar(t, /(?<![\p{L}\d])(?:me\s+)?(?:avis\p{L}*|lembr\p{L}*|alert\p{L}*|notific\p{L}*)(?:-me)?\s+(?:me\s+|com\s+|de\s+)?([^.;!\n]*?(?:antes|na\s+hora|no\s+hor[áa]rio|no\s+dia))(?=\s*(?:[.;!\n]|$))/iu)
  if (m) r.avisos = lerAvisos(m[1])

  // ---------- datas relativas "daqui a N ..." / "em N ..." ----------
  ;[t, m] = tirar(t, new RegExp(`${W}(?:daqui a|daqui|em)\\s+(\\d+)\\s*(min|minutos?|h|horas?|dias?|semanas?)${E}`, 'iu'))
  if (m) {
    const n = Number(m[1])
    const u = m[2].toLowerCase()
    if (u.startsWith('min')) { r.data = addMinutes(agora, n); r.temHora = true }
    else if (u.startsWith('h')) { r.data = addMinutes(agora, n * 60); r.temHora = true }
    else if (u.startsWith('d')) r.data = addDays(startOfDay(agora), n)
    else r.data = addDays(startOfDay(agora), n * 7)
  }

  // ---------- dia ----------
  let dia: Date | null = null
  if (!r.data) {
    const hoje = startOfDay(agora)
    // De madrugada (antes das 4h), "amanhã" é o dia que começa depois de dormir = a data de hoje
    const madrugada = agora.getHours() < 4
    ;[t, m] = tirar(t, new RegExp(`${W}depois de amanh[ãa]${E}`, 'iu'))
    if (m) dia = addDays(hoje, madrugada ? 1 : 2)
    if (!dia) { [t, m] = tirar(t, new RegExp(`${W}amanh[ãa]${E}`, 'iu')); if (m) dia = addDays(hoje, madrugada ? 0 : 1) }
    if (!dia) { [t, m] = tirar(t, new RegExp(`${W}hoje${E}`, 'iu')); if (m) dia = hoje }
    if (!dia) {
      ;[t, m] = tirar(t, new RegExp(`${W}(?:(?:na|no)\\s+)?(?:pr[óo]xim[ao]\\s+)?(domingo|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado)(?:-feira)?${E}`, 'iu'))
      if (m) {
        const alvo = DIAS[m[1].toLowerCase()] ?? DIAS[m[1].toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')]
        let diff = (alvo - hoje.getDay() + 7) % 7
        if (diff === 0) diff = 7
        dia = addDays(hoje, diff)
      }
    }
    if (!dia) {
      ;[t, m] = tirar(t, new RegExp(`${W}(?:semana que vem|pr[óo]xima semana)${E}`, 'iu'))
      if (m) dia = addDays(hoje, ((8 - hoje.getDay()) % 7) || 7) // próxima segunda
    }
    if (!dia) {
      ;[t, m] = tirar(t, /(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?![\d/])/u)
      if (m) {
        let ano = m[3] ? Number(m[3]) : hoje.getFullYear()
        if (ano < 100) ano += 2000
        dia = new Date(ano, Number(m[2]) - 1, Number(m[1]))
        if (!m[3] && dia < hoje) dia = new Date(ano + 1, Number(m[2]) - 1, Number(m[1]))
      }
    }
    if (!dia) {
      ;[t, m] = tirar(t, new RegExp(`${W}dia\\s+(\\d{1,2})${E}`, 'iu'))
      if (m) {
        const n = Number(m[1])
        dia = new Date(hoje.getFullYear(), hoje.getMonth(), n)
        if (dia < hoje) dia = new Date(hoje.getFullYear(), hoje.getMonth() + 1, n)
      }
    }
  }

  // ---------- hora ----------
  let hora: [number, number] | null = null
  if (!r.temHora) {
    ;[t, m] = tirar(t, new RegExp(`${W}(?:[àa]s?\\s+)?(\\d{1,2})(?:h(\\d{2})?|:(\\d{2}))(?:hs?)?${E}`, 'iu'))
    if (m) hora = [Number(m[1]), Number(m[2] ?? m[3] ?? 0)]
    if (!hora) {
      ;[t, m] = tirar(t, new RegExp(`${W}[àa]s\\s+(\\d{1,2})${E}`, 'iu'))
      if (m) hora = [Number(m[1]), 0]
    }
    if (!hora) { [t, m] = tirar(t, new RegExp(`${W}(?:ao\\s+)?meio[- ]dia${E}`, 'iu')); if (m) hora = [12, 0] }
    if (!hora) { [t, m] = tirar(t, new RegExp(`${W}(?:de|pela)\\s+manh[ãa]${E}`, 'iu')); if (m) hora = [9, 0] }
    if (!hora) { [t, m] = tirar(t, new RegExp(`${W}(?:[àa]|de|pela)\\s+tarde${E}`, 'iu')); if (m) hora = [14, 0] }
    if (!hora) { [t, m] = tirar(t, new RegExp(`${W}(?:[àa]|de|pela)\\s+noite${E}`, 'iu')); if (m) hora = [19, 0] }
    if (hora && (hora[0] > 23 || hora[1] > 59)) hora = null
  }

  if (!r.data && (dia || hora)) {
    let base = dia ?? startOfDay(agora)
    if (hora) {
      base = setMinutes(setHours(base, hora[0]), hora[1])
      // "15h" sem dia e já passou → amanhã
      if (!dia && base < agora) base = addDays(base, 1)
      r.temHora = true
    }
    r.data = base
  }

  if (r.data) {
    // "até", "ate", "para", "pra" que ligavam o texto à data viram só sinal de prazo
    const antes = t
    t = t.replace(new RegExp(`${W}at[ée]${E}`, 'giu'), ' ')
    if (t !== antes) r.ehPrazo = true
    t = t.replace(/(?<![\p{L}\d])(?:para|pra|no|na|dia|de)(?=\s*(?:[,;:.\-–]|$))/giu, ' ')
  }

  r.titulo = t
    .replace(/\s+/g, ' ')
    .replace(/\s+([,;:.!?])/g, '$1')
    .replace(/([,;:])(?:\s*[,;:])+/g, '$1')
    .replace(/^[\s,;:.\-–]+|[\s,;:.\-–]+$/g, '')
    .trim()
  if (r.titulo) r.titulo = r.titulo[0].toLocaleUpperCase('pt-BR') + r.titulo.slice(1)
  return r
}
