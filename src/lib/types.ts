export type Area = 'pessoal' | 'profissional'
export type Status = 'inbox' | 'a_fazer' | 'fazendo' | 'aguardando' | 'feito'
export type Prioridade = 1 | 2 | 3 | 4 // 1 = urgente, 4 = baixa
export type Recorrencia = null | 'diaria' | 'dias_uteis' | 'semanal' | 'mensal'

export interface Subtarefa {
  id: string
  titulo: string
  feito: boolean
}

export interface Demanda {
  id: string
  titulo: string
  notas: string
  area: Area
  projeto_id: string | null
  prioridade: Prioridade
  status: Status
  importante: boolean
  prazo: string | null // ISO
  inicio: string | null // ISO — bloco na agenda
  duracao_min: number
  recorrencia: Recorrencia
  subtarefas: Subtarefa[]
  concluida_em: string | null
  criada_em: string
}

export interface Lembrete {
  id: string
  demanda_id: string
  quando: string // ISO
  insistente: boolean
  intervalo_min: number
  enviado_em: string | null
  confirmado: boolean
}

export interface Projeto {
  id: string
  nome: string
  area: Area
  cor: string
}

export interface Preferencias {
  resumo_manha: string // HH:MM
  resumo_noite: string
  timezone: string
  silencio_inicio: string
  silencio_fim: string
  silencio_fds_profissional: boolean
}

export const PREFS_PADRAO: Preferencias = {
  resumo_manha: '07:30',
  resumo_noite: '20:00',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  silencio_inicio: '22:30',
  silencio_fim: '07:00',
  silencio_fds_profissional: true,
}

export const STATUS_LABEL: Record<Status, string> = {
  inbox: 'Entrada',
  a_fazer: 'A fazer',
  fazendo: 'Fazendo',
  aguardando: 'Aguardando',
  feito: 'Feito',
}

export const PRIORIDADE_INFO: Record<Prioridade, { label: string; cor: string }> = {
  1: { label: 'Urgente', cor: '#f43f5e' },
  2: { label: 'Alta', cor: '#f59e0b' },
  3: { label: 'Média', cor: '#3b82f6' },
  4: { label: 'Baixa', cor: '#64748b' },
}

export const AREA_INFO: Record<Area, { label: string; cor: string; emoji: string }> = {
  pessoal: { label: 'Pessoal', cor: '#d946ef', emoji: '🏠' },
  profissional: { label: 'Profissional', cor: '#06b6d4', emoji: '💼' },
}

export const uid = () => crypto.randomUUID()

export function novaDemanda(parcial: Partial<Demanda> = {}): Demanda {
  return {
    id: uid(),
    titulo: '',
    notas: '',
    area: 'pessoal',
    projeto_id: null,
    prioridade: 4,
    status: 'inbox',
    importante: false,
    prazo: null,
    inicio: null,
    duracao_min: 30,
    recorrencia: null,
    subtarefas: [],
    concluida_em: null,
    criada_em: new Date().toISOString(),
    ...parcial,
  }
}
