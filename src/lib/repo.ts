import { supabase } from './supabase'
import { PREFS_PADRAO, type Demanda, type Lembrete, type Preferencias, type Projeto } from './types'

export interface Dados {
  demandas: Demanda[]
  lembretes: Lembrete[]
  projetos: Projeto[]
  prefs: Preferencias
}

/** Camada de dados: usa Supabase quando há login, senão guarda no navegador. */
export interface Repo {
  carregar(): Promise<Dados>
  salvarDemanda(d: Demanda): Promise<void>
  excluirDemanda(id: string): Promise<void>
  salvarLembrete(l: Lembrete): Promise<void>
  excluirLembrete(id: string): Promise<void>
  salvarProjeto(p: Projeto): Promise<void>
  excluirProjeto(id: string): Promise<void>
  salvarPrefs(p: Preferencias): Promise<void>
}

// ---------- Local (navegador) ----------
const CHAVE = 'fluxo:dados:v1'

function lerLocal(): Dados {
  try {
    const raw = localStorage.getItem(CHAVE)
    if (raw) return { prefs: PREFS_PADRAO, ...JSON.parse(raw) }
  } catch {}
  return { demandas: [], lembretes: [], projetos: [], prefs: PREFS_PADRAO }
}
function gravarLocal(fn: (d: Dados) => void) {
  const d = lerLocal()
  fn(d)
  localStorage.setItem(CHAVE, JSON.stringify(d))
}
function upsert<T extends { id: string }>(lista: T[], item: T) {
  const i = lista.findIndex((x) => x.id === item.id)
  if (i >= 0) lista[i] = item
  else lista.push(item)
}

export const repoLocal: Repo = {
  async carregar() {
    return lerLocal()
  },
  async salvarDemanda(x) {
    gravarLocal((d) => upsert(d.demandas, x))
  },
  async excluirDemanda(id) {
    gravarLocal((d) => {
      d.demandas = d.demandas.filter((x) => x.id !== id)
      d.lembretes = d.lembretes.filter((x) => x.demanda_id !== id)
    })
  },
  async salvarLembrete(x) {
    gravarLocal((d) => upsert(d.lembretes, x))
  },
  async excluirLembrete(id) {
    gravarLocal((d) => (d.lembretes = d.lembretes.filter((x) => x.id !== id)))
  },
  async salvarProjeto(x) {
    gravarLocal((d) => upsert(d.projetos, x))
  },
  async excluirProjeto(id) {
    gravarLocal((d) => {
      d.projetos = d.projetos.filter((x) => x.id !== id)
      d.demandas.forEach((t) => t.projeto_id === id && (t.projeto_id = null))
    })
  },
  async salvarPrefs(p) {
    gravarLocal((d) => (d.prefs = p))
  },
}

// ---------- Supabase (nuvem) ----------
function ok<T>(r: { data: T; error: unknown }): T {
  if (r.error) throw r.error
  return r.data
}

export const repoNuvem: Repo = {
  async carregar() {
    const sb = supabase!
    const [d, l, p, pr] = await Promise.all([
      sb.from('demandas').select('*').order('criada_em'),
      sb.from('lembretes').select('id,demanda_id,quando,insistente,intervalo_min,enviado_em,confirmado'),
      sb.from('projetos').select('id,nome,area,cor').order('nome'),
      sb.from('preferencias').select('*').maybeSingle(),
    ])
    const prefsDb = ok(pr) as Partial<Preferencias> | null
    const prefs: Preferencias = { ...PREFS_PADRAO, ...(prefsDb ?? {}) }
    ;(['resumo_manha', 'resumo_noite', 'silencio_inicio', 'silencio_fim'] as const).forEach(
      (k) => (prefs[k] = String(prefs[k]).slice(0, 5)),
    )
    if (!prefsDb) await this.salvarPrefs(prefs)
    return {
      demandas: (ok(d) as Demanda[]).map(({ user_id: _u, ...x }: any) => x),
      lembretes: ok(l) as Lembrete[],
      projetos: ok(p) as Projeto[],
      prefs,
    }
  },
  async salvarDemanda(x) {
    ok(await supabase!.from('demandas').upsert(x))
  },
  async excluirDemanda(id) {
    ok(await supabase!.from('demandas').delete().eq('id', id))
  },
  async salvarLembrete(x) {
    ok(await supabase!.from('lembretes').upsert(x))
  },
  async excluirLembrete(id) {
    ok(await supabase!.from('lembretes').delete().eq('id', id))
  },
  async salvarProjeto(x) {
    ok(await supabase!.from('projetos').upsert(x))
  },
  async excluirProjeto(id) {
    ok(await supabase!.from('projetos').delete().eq('id', id))
  },
  async salvarPrefs(p) {
    const { data } = await supabase!.auth.getUser()
    ok(await supabase!.from('preferencias').upsert({ user_id: data.user!.id, ...p }))
  },
}
