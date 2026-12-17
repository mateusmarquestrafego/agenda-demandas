import { Suspense, lazy, useEffect, useState, type ComponentType } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Toaster } from 'sonner'
import type { Session } from '@supabase/supabase-js'
import {
  CalendarDays, Columns3, Grid2x2, Inbox, LayoutDashboard, Menu, Plus, Settings, Sun, CalendarRange, X, Cloud, HardDrive,
} from 'lucide-react'
import { supabase, supabaseConfigurado } from './lib/supabase'
import { StoreProvider, useStore } from './lib/store'
import { useAlertas } from './lib/useAlertas'
import { novaDemanda } from './lib/types'
import { transicaoPagina } from './components/ui'
import { som } from './lib/sons'
import Editor from './components/Editor'
import AvisoAlertas from './components/AvisoAlertas'
import Login from './views/Login'
import Hoje from './views/Hoje'
import Entrada from './views/Entrada'
import Proximos from './views/Proximos'
const Agenda = lazy(() => import('./views/Agenda'))
const Kanban = lazy(() => import('./views/Kanban'))
const Matriz = lazy(() => import('./views/Matriz'))
const Painel = lazy(() => import('./views/Painel'))
const Ajustes = lazy(() => import('./views/Ajustes'))

type Vista = 'hoje' | 'entrada' | 'proximos' | 'agenda' | 'quadro' | 'matriz' | 'painel' | 'ajustes'
const VISTAS: { id: Vista; label: string; Icone: ComponentType<{ size?: number }>; C: ComponentType }[] = [
  { id: 'hoje', label: 'Hoje', Icone: Sun, C: Hoje },
  { id: 'entrada', label: 'Entrada', Icone: Inbox, C: Entrada },
  { id: 'proximos', label: 'Próximos', Icone: CalendarRange, C: Proximos },
  { id: 'agenda', label: 'Agenda', Icone: CalendarDays, C: Agenda },
  { id: 'quadro', label: 'Quadro', Icone: Columns3, C: Kanban },
  { id: 'matriz', label: 'Matriz', Icone: Grid2x2, C: Matriz },
  { id: 'painel', label: 'Painel', Icone: LayoutDashboard, C: Painel },
  { id: 'ajustes', label: 'Ajustes', Icone: Settings, C: Ajustes },
]
const MOBILE: Vista[] = ['hoje', 'entrada', 'agenda', 'quadro']

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [pronto, setPronto] = useState(!supabaseConfigurado)
  const [local, setLocal] = useState(() => !supabaseConfigurado || localStorage.getItem('fluxo:modo-local') === '1')

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setPronto(true) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  return (
    <>
      <div className="aurora"><span /><span /><span /></div>
      <Toaster position={innerWidth < 768 ? 'top-center' : 'bottom-right'} richColors closeButton theme="system" toastOptions={{ className: 'glass' }} />
      {!pronto ? (
        <Carregando />
      ) : !session && !local ? (
        <Login usarLocal={() => { localStorage.setItem('fluxo:modo-local', '1'); setLocal(true) }} />
      ) : (
        <StoreProvider session={session} local={!session}>
          <Casca />
        </StoreProvider>
      )}
    </>
  )
}

function Carregando() {
  return (
    <div className="relative z-10 h-full grid place-items-center">
      <motion.div className="size-14 rounded-2xl btn-grad" animate={{ rotate: [0, 90, 180, 270, 360], borderRadius: ['30%', '50%', '30%'] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }} />
    </div>
  )
}

function Casca() {
  const s = useStore()
  const [vista, setVistaState] = useState<Vista>(() => (localStorage.getItem('fluxo:vista') as Vista) || 'hoje')
  const [menuAberto, setMenuAberto] = useState(false)
  useAlertas()

  const setVista = (v: Vista) => {
    som('navegar')
    setVistaState(v)
    localStorage.setItem('fluxo:vista', v)
    setMenuAberto(false)
    scrollTo({ top: 0, behavior: 'smooth' })
  }

  // outras partes do app pedem para trocar de tela (ex.: botão "Ver" ao criar)
  useEffect(() => {
    const h = (e: Event) => setVista((e as CustomEvent<Vista>).detail)
    addEventListener('fluxo:ir', h)
    return () => removeEventListener('fluxo:ir', h)
  }, [])

  // atalhos 1-8 para trocar de tela
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || e.ctrlKey || e.metaKey || e.altKey) return
      const n = Number(e.key)
      if (n >= 1 && n <= VISTAS.length) setVista(VISTAS[n - 1].id)
    }
    addEventListener('keydown', h)
    return () => removeEventListener('keydown', h)
  }, [])

  const contagens: Partial<Record<Vista, number>> = {
    entrada: s.visiveis.filter((d) => d.status === 'inbox' && !d.prazo && !d.inicio).length,
    hoje: s.visiveis.filter((d) => {
      if (d.status === 'feito') return false
      const r = d.inicio ?? d.prazo
      return !!r && new Date(r) <= new Date(new Date().setHours(23, 59, 59))
    }).length,
  }
  const Atual = VISTAS.find((v) => v.id === vista)!.C

  return (
    <div className="relative z-10 flex min-h-full">
      {/* ---------- Barra lateral (desktop) ---------- */}
      <aside className="hidden md:flex flex-col w-60 shrink-0 p-4 sticky top-0 h-screen">
        <div className="flex items-center gap-2.5 px-2 mb-7 mt-1">
          <motion.div whileHover={{ rotate: 12, scale: 1.08 }} className="size-9 rounded-xl btn-grad grid place-items-center">
            <svg viewBox="0 0 24 24" className="size-5"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" /></svg>
          </motion.div>
          <span className="text-xl font-extrabold tracking-tight">Fluxo</span>
        </div>
        <nav className="flex flex-col gap-1">
          {VISTAS.map((v, i) => (
            <button key={v.id} onClick={() => setVista(v.id)}
              className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${vista === v.id ? 'text-ink' : 'text-muted hover:text-ink'}`}>
              {vista === v.id && (
                <motion.span layoutId="nav-ativo" className="absolute inset-0 glass rounded-xl shadow-card"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
              )}
              <span className={`relative ${vista === v.id ? 'text-accent' : ''}`}><v.Icone size={18} /></span>
              <span className="relative">{v.label}</span>
              {!!contagens[v.id] && (
                <motion.span key={contagens[v.id]} initial={{ scale: 0.4 }} animate={{ scale: 1 }}
                  className="relative ml-auto text-[11px] font-bold rounded-full px-1.5 min-w-5 text-center bg-accent/15 text-accent">
                  {contagens[v.id]}
                </motion.span>
              )}
              <kbd className="relative ml-auto text-[10px] text-muted/60 hidden xl:block" style={{ marginLeft: contagens[v.id] ? 6 : 'auto' }}>{i + 1}</kbd>
            </button>
          ))}
        </nav>
        <motion.button whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }} onClick={() => s.abrirEditor(novaDemanda({ area: s.filtro === 'todas' ? 'pessoal' : s.filtro }))}
          className="btn-grad text-white font-bold rounded-xl py-2.5 mt-5 inline-flex items-center justify-center gap-2">
          <Plus size={18} /> Nova demanda
        </motion.button>
        <div className="mt-auto flex items-center gap-2 text-xs text-muted px-2">
          {s.modo === 'nuvem' ? <><Cloud size={14} className="text-emerald-500" /> Sincronizado</> : <><HardDrive size={14} /> Só neste aparelho</>}
        </div>
      </aside>

      {/* ---------- Conteúdo ---------- */}
      <main className="flex-1 min-w-0 px-4 md:px-8 pt-5 md:pt-8 pb-28 md:pb-10">
        <div className="max-w-6xl mx-auto">
          {!s.carregando && <AvisoAlertas />}
          {s.carregando ? <Esqueleto /> : (
            <AnimatePresence mode="wait">
              <motion.div key={vista} {...transicaoPagina}>
                <Suspense fallback={<Esqueleto />}><Atual /></Suspense>
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </main>

      {/* ---------- Navegação inferior (celular) ---------- */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(env(safe-area-inset-bottom),12px)]">
        <div className="glass rounded-3xl shadow-card flex items-center justify-around px-2 py-1.5 relative">
          {MOBILE.slice(0, 2).map((id) => <BotaoMobile key={id} id={id} ativo={vista === id} onClick={() => setVista(id)} n={contagens[id]} />)}
          <motion.button whileTap={{ scale: 0.88 }} onClick={() => s.abrirEditor(novaDemanda({ area: s.filtro === 'todas' ? 'pessoal' : s.filtro }))}
            className="btn-grad text-white size-14 -mt-8 rounded-2xl grid place-items-center shadow-xl" aria-label="Nova demanda">
            <Plus size={26} />
          </motion.button>
          {MOBILE.slice(2).map((id) => <BotaoMobile key={id} id={id} ativo={vista === id} onClick={() => setVista(id)} />)}
          <button onClick={() => { som('abrir'); setMenuAberto(true) }} className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-bold ${!MOBILE.includes(vista) ? 'text-accent' : 'text-muted'}`}>
            <Menu size={20} /> Mais
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {menuAberto && (
          <motion.div className="md:hidden fixed inset-0 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMenuAberto(false)} />
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              className="absolute bottom-0 inset-x-0 bg-bg rounded-t-3xl p-5 pb-[max(env(safe-area-inset-bottom),20px)] border-t border-line">
              <div className="flex items-center mb-4">
                <span className="font-extrabold text-lg">Menu</span>
                <button onClick={() => setMenuAberto(false)} className="ml-auto p-1 text-muted"><X size={20} /></button>
              </div>
              <div className="grid grid-cols-4 gap-3">
                {VISTAS.map((v, i) => (
                  <motion.button key={v.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                    onClick={() => setVista(v.id)}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl py-3 text-xs font-bold ${vista === v.id ? 'btn-grad text-white' : 'bg-surface-2 text-muted'}`}>
                    <v.Icone size={22} /> {v.label}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Editor />
    </div>
  )
}

function BotaoMobile({ id, ativo, onClick, n }: { id: Vista; ativo: boolean; onClick: () => void; n?: number }) {
  const v = VISTAS.find((x) => x.id === id)!
  return (
    <button onClick={onClick} className={`relative flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-bold transition-colors ${ativo ? 'text-accent' : 'text-muted'}`}>
      <motion.span animate={{ y: ativo ? -2 : 0, scale: ativo ? 1.12 : 1 }}><v.Icone size={20} /></motion.span>
      {v.label}
      {ativo && <motion.span layoutId="mob-ativo" className="absolute -bottom-1 size-1 rounded-full bg-accent" />}
      {!!n && <span className="absolute -top-0.5 right-0.5 text-[9px] bg-rose-500 text-white rounded-full px-1 min-w-4 text-center">{n}</span>}
    </button>
  )
}

function Esqueleto() {
  return (
    <div className="grid gap-3">
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.div key={i} className="h-16 rounded-2xl bg-surface-2" animate={{ opacity: [0.4, 0.8, 0.4] }} transition={{ duration: 1.4, repeat: Infinity, delay: i * 0.1 }} />
      ))}
    </div>
  )
}
