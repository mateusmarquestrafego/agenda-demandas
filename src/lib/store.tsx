import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { addMinutes, isAfter, setHours, setMinutes, startOfDay } from 'date-fns'
import type { Session } from '@supabase/supabase-js'
import { repoLocal, repoNuvem, type Repo } from './repo'
import { supabase } from './supabase'
import { interpretar } from './parse'
import { ehHoje, fimDoDia, proximaData } from './datas'
import { som } from './sons'
import {
  PREFS_PADRAO, novaDemanda, uid,
  type Area, type Demanda, type Lembrete, type Preferencias, type Projeto, type Status,
} from './types'

export type FiltroArea = 'todas' | Area

interface Ctx {
  modo: 'local' | 'nuvem'
  session: Session | null
  carregando: boolean
  demandas: Demanda[]
  lembretes: Lembrete[]
  projetos: Projeto[]
  prefs: Preferencias
  filtro: FiltroArea
  setFiltro: (f: FiltroArea) => void
  visiveis: Demanda[]
  criarRapido: (texto: string, extra?: Partial<Demanda>) => Promise<Demanda | null>
  salvar: (d: Demanda) => Promise<void>
  excluir: (id: string) => Promise<void>
  alternarConcluida: (id: string, semSom?: boolean) => Promise<boolean>
  mudarStatus: (id: string, s: Status) => Promise<void>
  agendar: (id: string, inicio: Date | null, duracao?: number) => Promise<void>
  definirLembretes: (demandaId: string, lista: Lembrete[]) => Promise<void>
  adiarLembrete: (id: string, minutos: number) => Promise<void>
  dispensarLembrete: (id: string) => Promise<void>
  salvarProjeto: (p: Projeto) => Promise<void>
  excluirProjeto: (id: string) => Promise<void>
  salvarPrefs: (p: Preferencias) => Promise<void>
  editando: Demanda | null
  abrirEditor: (d: Demanda | null) => void
  sair: () => Promise<void>
}

const StoreCtx = createContext<Ctx>(null!)
export const useStore = () => useContext(StoreCtx)

const CORES = ['#8b5cf6', '#06b6d4', '#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#84cc16']

/** Lembretes padrão para uma demanda com data. */
export function lembretesPadrao(d: Demanda, temHora: boolean, insistente = false): Lembrete[] {
  const ref = d.inicio ?? d.prazo
  if (!ref) return []
  const quando = new Date(ref)
  const agora = new Date()
  const base = (q: Date, ins = false): Lembrete => ({
    id: uid(), demanda_id: d.id, quando: q.toISOString(), insistente: ins, intervalo_min: 5,
    enviado_em: null, confirmado: false,
  })
  const out: Lembrete[] = []
  if (temHora) {
    const antes = addMinutes(quando, -15)
    if (isAfter(antes, agora)) out.push(base(antes))
    if (isAfter(quando, agora) || insistente) out.push(base(quando, insistente))
  } else {
    const manha = setMinutes(setHours(startOfDay(quando), 9), 0)
    if (isAfter(manha, agora)) out.push(base(manha, insistente))
  }
  return out
}

/** Lembretes pedidos na frase ("avisar 3 dias antes…"), sempre com um no próprio horário. */
export function lembretesPedidos(d: Demanda, temHora: boolean, minutosAntes: number[], insistente = false): Lembrete[] {
  const ref = d.inicio ?? d.prazo
  if (!ref) return []
  const base = new Date(ref)
  if (!temHora) base.setHours(9, 0, 0, 0) // dia inteiro: referência às 9h do dia
  const agora = Date.now()
  return [...new Set([...minutosAntes, 0])]
    .map((min) => new Date(base.getTime() - min * 60_000))
    .filter((q) => q.getTime() > agora)
    .sort((a, b) => a.getTime() - b.getTime())
    .map((q, i, arr) => ({
      id: uid(), demanda_id: d.id, quando: q.toISOString(), insistente: insistente && i === arr.length - 1,
      intervalo_min: 5, enviado_em: null, confirmado: false,
    }))
}

export function StoreProvider({ children, session, local }: { children: ReactNode; session: Session | null; local: boolean }) {
  const modo: 'local' | 'nuvem' = !local && session ? 'nuvem' : 'local'
  const repo: Repo = modo === 'nuvem' ? repoNuvem : repoLocal
  const [carregando, setCarregando] = useState(true)
  const [demandas, setDemandas] = useState<Demanda[]>([])
  const [lembretes, setLembretes] = useState<Lembrete[]>([])
  const [projetos, setProjetos] = useState<Projeto[]>([])
  const [prefs, setPrefs] = useState<Preferencias>(PREFS_PADRAO)
  const [filtro, setFiltroState] = useState<FiltroArea>(() => (localStorage.getItem('fluxo:filtro') as FiltroArea) || 'todas')
  const [editando, setEditando] = useState<Demanda | null>(null)
  const ref = useRef({ demandas, lembretes, projetos })
  ref.current = { demandas, lembretes, projetos }

  const recarregar = useCallback(async () => {
    try {
      const d = await repo.carregar()
      setDemandas(d.demandas)
      setLembretes(d.lembretes)
      setProjetos(d.projetos)
      setPrefs(d.prefs)
    } catch (e: any) {
      toast.error('Não foi possível carregar seus dados', { description: e?.message })
    } finally {
      setCarregando(false)
    }
  }, [repo])

  useEffect(() => {
    setCarregando(true)
    recarregar()
  }, [recarregar])

  // Sincroniza em tempo real entre aparelhos (modo nuvem)
  useEffect(() => {
    if (modo !== 'nuvem' || !supabase) return
    let t: number | undefined
    const agendarRecarga = () => {
      clearTimeout(t)
      t = window.setTimeout(recarregar, 600)
    }
    const ch = supabase
      .channel('fluxo-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'demandas' }, agendarRecarga)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lembretes' }, agendarRecarga)
      .subscribe()
    const foco = () => document.visibilityState === 'visible' && agendarRecarga()
    document.addEventListener('visibilitychange', foco)
    return () => {
      supabase!.removeChannel(ch)
      document.removeEventListener('visibilitychange', foco)
    }
  }, [modo, recarregar])

  const falhou = (e: any) => {
    som('erro')
    toast.error('Falha ao salvar', { description: e?.message ?? String(e) })
  }

  const setFiltro = (f: FiltroArea) => {
    setFiltroState(f)
    localStorage.setItem('fluxo:filtro', f)
  }

  const salvar = useCallback(async (d: Demanda) => {
    setDemandas((l) => (l.some((x) => x.id === d.id) ? l.map((x) => (x.id === d.id ? d : x)) : [...l, d]))
    await repo.salvarDemanda(d).catch(falhou)
  }, [repo])

  const salvarProjeto = useCallback(async (p: Projeto) => {
    setProjetos((l) => (l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? p : x)) : [...l, p]))
    await repo.salvarProjeto(p).catch(falhou)
  }, [repo])

  const definirLembretes = useCallback(async (demandaId: string, lista: Lembrete[]) => {
    const antigos = ref.current.lembretes.filter((l) => l.demanda_id === demandaId)
    const removidos = antigos.filter((a) => !lista.some((n) => n.id === a.id))
    setLembretes((l) => [...l.filter((x) => x.demanda_id !== demandaId), ...lista])
    try {
      await Promise.all(removidos.map((r) => repo.excluirLembrete(r.id)))
      for (const l of lista) await repo.salvarLembrete(l)
    } catch (e) { falhou(e) }
  }, [repo])

  const criarRapido = useCallback(async (texto: string, extra: Partial<Demanda> = {}) => {
    const p = interpretar(texto)
    if (!p.titulo) return null
    let projeto_id: string | null = extra.projeto_id ?? null
    const area: Area = p.area ?? extra.area ?? (filtro !== 'todas' ? filtro : 'pessoal')
    if (p.projeto) {
      const existente = ref.current.projetos.find((x) => x.nome.toLowerCase() === p.projeto!.toLowerCase())
      if (existente) projeto_id = existente.id
      else {
        const novo: Projeto = { id: uid(), nome: p.projeto, area, cor: CORES[ref.current.projetos.length % CORES.length] }
        await salvarProjeto(novo)
        projeto_id = novo.id
      }
    }
    const d = novaDemanda({
      status: p.data ? 'a_fazer' : 'inbox',
      ...extra,
      titulo: p.titulo,
      area,
      projeto_id,
      prioridade: p.prioridade ?? extra.prioridade ?? 4,
      importante: p.importante || !!extra.importante,
      prazo: p.data ? (p.temHora ? p.data : fimDoDia(p.data)).toISOString() : extra.prazo ?? null,
      inicio: p.data && p.temHora && !p.ehPrazo ? p.data.toISOString() : p.data ? null : extra.inicio ?? null,
    })
    som('criar')
    await salvar(d)
    const temHora = p.data ? p.temHora : !!extra.inicio
    const lems = p.avisos.length ? lembretesPedidos(d, temHora, p.avisos, p.insistente) : lembretesPadrao(d, temHora, p.insistente)
    if (lems.length) await definirLembretes(d.id, lems)
    return d
  }, [filtro, salvar, salvarProjeto, definirLembretes])

  const excluir = useCallback(async (id: string) => {
    const d = ref.current.demandas.find((x) => x.id === id)
    const lems = ref.current.lembretes.filter((l) => l.demanda_id === id)
    if (!d) return
    setDemandas((l) => l.filter((x) => x.id !== id))
    setLembretes((l) => l.filter((x) => x.demanda_id !== id))
    await repo.excluirDemanda(id).catch(falhou)
    som('excluir')
    toast('Demanda excluída', {
      description: d.titulo,
      action: {
        label: 'Desfazer',
        onClick: async () => {
          som('desfazer')
          await salvar(d)
          await definirLembretes(d.id, lems)
        },
      },
    })
  }, [repo, salvar, definirLembretes])

  const alternarConcluida = useCallback(async (id: string, semSom = false) => {
    const d = ref.current.demandas.find((x) => x.id === id)
    if (!d) return false
    const concluindo = d.status !== 'feito'
    if (!semSom) som(concluindo ? 'concluir' : 'reabrir')
    if (concluindo && ehHoje(d)) {
      // era a última de hoje? fanfarra!
      const restantes = ref.current.demandas.filter((x) => x.id !== id && x.status !== 'feito' && ehHoje(x))
      if (!restantes.length) setTimeout(() => som('dia-zerado'), 450)
    }
    await salvar({
      ...d,
      status: concluindo ? 'feito' : d.prazo || d.inicio ? 'a_fazer' : 'inbox',
      concluida_em: concluindo ? new Date().toISOString() : null,
    })
    const lems = ref.current.lembretes.filter((l) => l.demanda_id === id)
    if (concluindo && lems.length) await definirLembretes(id, lems.map((l) => ({ ...l, confirmado: true })))

    // Repetição: cria a próxima ocorrência
    if (concluindo && d.recorrencia && (d.prazo || d.inicio)) {
      const prox = novaDemanda({
        ...d,
        id: uid(),
        status: 'a_fazer',
        concluida_em: null,
        criada_em: new Date().toISOString(),
        subtarefas: d.subtarefas.map((s) => ({ ...s, id: uid(), feito: false })),
        prazo: d.prazo ? proximaData(d.prazo, d.recorrencia) : null,
        inicio: d.inicio ? proximaData(d.inicio, d.recorrencia) : null,
      })
      await salvar(prox)
      const refAntiga = new Date((d.inicio ?? d.prazo)!).getTime()
      const refNova = new Date((prox.inicio ?? prox.prazo)!).getTime()
      const novos = lems.map((l) => ({
        ...l, id: uid(), demanda_id: prox.id, enviado_em: null, confirmado: false,
        quando: new Date(new Date(l.quando).getTime() + (refNova - refAntiga)).toISOString(),
      }))
      if (novos.length) await definirLembretes(prox.id, novos)
      toast.success('Próxima ocorrência criada', { description: `${prox.titulo}` })
    }
    return concluindo
  }, [salvar, definirLembretes])

  const mudarStatus = useCallback(async (id: string, s: Status) => {
    const d = ref.current.demandas.find((x) => x.id === id)
    if (!d || d.status === s) return
    if (s === 'feito' || d.status === 'feito') {
      await alternarConcluida(id)
      if (s !== 'feito') {
        const atual = ref.current.demandas.find((x) => x.id === id)
        if (atual) await salvar({ ...atual, status: s })
      }
      return
    }
    await salvar({ ...d, status: s })
  }, [salvar, alternarConcluida])

  const agendar = useCallback(async (id: string, inicio: Date | null, duracao?: number) => {
    const d = ref.current.demandas.find((x) => x.id === id)
    if (!d) return
    const novo: Demanda = {
      ...d,
      inicio: inicio?.toISOString() ?? null,
      duracao_min: duracao ?? d.duracao_min,
      status: d.status === 'inbox' && inicio ? 'a_fazer' : d.status,
      prazo: d.prazo ?? (inicio ? inicio.toISOString() : null),
    }
    await salvar(novo)
    // reposiciona lembretes pendentes junto com o bloco
    if (inicio && d.inicio) {
      const delta = inicio.getTime() - new Date(d.inicio).getTime()
      const lems = ref.current.lembretes.filter((l) => l.demanda_id === id && !l.confirmado)
      if (lems.length && delta)
        await definirLembretes(id, ref.current.lembretes.filter((l) => l.demanda_id === id).map((l) =>
          l.confirmado ? l : { ...l, enviado_em: null, quando: new Date(new Date(l.quando).getTime() + delta).toISOString() }))
    } else if (inicio && !ref.current.lembretes.some((l) => l.demanda_id === id)) {
      await definirLembretes(id, lembretesPadrao(novo, true))
    }
  }, [salvar, definirLembretes])

  const adiarLembrete = useCallback(async (id: string, minutos: number) => {
    const l = ref.current.lembretes.find((x) => x.id === id)
    if (!l) return
    som('adiar')
    const novo = { ...l, quando: addMinutes(new Date(), minutos).toISOString(), enviado_em: null, confirmado: false }
    setLembretes((ls) => ls.map((x) => (x.id === id ? novo : x)))
    await repo.salvarLembrete(novo).catch(falhou)
  }, [repo])

  const dispensarLembrete = useCallback(async (id: string) => {
    const l = ref.current.lembretes.find((x) => x.id === id)
    if (!l) return
    const novo = { ...l, confirmado: true }
    setLembretes((ls) => ls.map((x) => (x.id === id ? novo : x)))
    await repo.salvarLembrete(novo).catch(falhou)
  }, [repo])

  const excluirProjeto = useCallback(async (id: string) => {
    setProjetos((l) => l.filter((x) => x.id !== id))
    setDemandas((l) => l.map((d) => (d.projeto_id === id ? { ...d, projeto_id: null } : d)))
    await repo.excluirProjeto(id).catch(falhou)
  }, [repo])

  const salvarPrefs = useCallback(async (p: Preferencias) => {
    setPrefs(p)
    await repo.salvarPrefs(p).catch(falhou)
  }, [repo])

  const visiveis = useMemo(
    () => (filtro === 'todas' ? demandas : demandas.filter((d) => d.area === filtro)),
    [demandas, filtro],
  )

  const sair = async () => {
    localStorage.removeItem('fluxo:modo-local')
    if (supabase) await supabase.auth.signOut()
    location.reload()
  }

  const valor: Ctx = {
    modo, session, carregando, demandas, lembretes, projetos, prefs, filtro, setFiltro, visiveis,
    criarRapido, salvar, excluir, alternarConcluida, mudarStatus, agendar, definirLembretes,
    adiarLembrete, dispensarLembrete, salvarProjeto, excluirProjeto, salvarPrefs,
    editando, abrirEditor: setEditando, sair,
  }
  return <StoreCtx.Provider value={valor}>{children}</StoreCtx.Provider>
}
