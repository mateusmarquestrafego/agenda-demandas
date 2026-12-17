import {
  addDays, addMonths, addWeeks, differenceInCalendarDays, format, isBefore, isSameDay, isToday, isTomorrow,
  isYesterday, startOfDay,
} from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { Demanda, Recorrencia } from './types'

export const fmt = (d: Date | string, f: string) => format(new Date(d), f, { locale: ptBR })

export function rotuloData(iso: string | null, comHora = true): string {
  if (!iso) return ''
  const d = new Date(iso)
  const temHora = !(d.getHours() === 23 && d.getMinutes() === 59)
  const h = comHora && temHora ? ` ${fmt(d, 'HH:mm')}` : ''
  if (isToday(d)) return `Hoje${h}`
  if (isTomorrow(d)) return `Amanhã${h}`
  if (isYesterday(d)) return `Ontem${h}`
  const diff = differenceInCalendarDays(d, new Date())
  if (diff > 0 && diff < 7) return `${fmt(d, 'EEEE')}${h}`
  return `${fmt(d, "d 'de' MMM")}${h}`
}

export const atrasada = (d: Demanda) =>
  d.status !== 'feito' && !!d.prazo && isBefore(new Date(d.prazo), new Date())

export const ehHoje = (d: Demanda) => {
  const ref = d.inicio ?? d.prazo
  return !!ref && isSameDay(new Date(ref), new Date())
}

export const fimDoDia = (d: Date) => {
  const x = new Date(d)
  x.setHours(23, 59, 0, 0)
  return x
}

export function proximaData(iso: string, rec: Recorrencia): string {
  let d = new Date(iso)
  const hoje = startOfDay(new Date())
  const passo = (x: Date) => {
    switch (rec) {
      case 'diaria': return addDays(x, 1)
      case 'dias_uteis': {
        let y = addDays(x, 1)
        while (y.getDay() === 0 || y.getDay() === 6) y = addDays(y, 1)
        return y
      }
      case 'semanal': return addWeeks(x, 1)
      case 'mensal': return addMonths(x, 1)
      default: return x
    }
  }
  d = passo(d)
  // se estava muito atrasada, avança até hoje ou depois
  let guarda = 0
  while (isBefore(d, hoje) && guarda++ < 400) d = passo(d)
  return d.toISOString()
}

export const REC_LABEL: Record<Exclude<Recorrencia, null>, string> = {
  diaria: 'Todo dia',
  dias_uteis: 'Dias úteis',
  semanal: 'Toda semana',
  mensal: 'Todo mês',
}

export function saudacao() {
  const h = new Date().getHours()
  if (h < 5) return 'Boa madrugada'
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}
