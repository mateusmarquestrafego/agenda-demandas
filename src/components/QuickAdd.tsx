import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Plus, Sparkles, CalendarClock, Flag, BellRing, Hash, Star, CornerDownLeft } from 'lucide-react'
import { toast } from 'sonner'
import { interpretar } from '../lib/parse'
import { useStore } from '../lib/store'
import { AREA_INFO, PRIORIDADE_INFO, type Demanda } from '../lib/types'
import { ehHoje, fimDoDia, rotuloData } from '../lib/datas'
import { som } from '../lib/sons'

function rotuloAntes(min: number) {
  if (min === 0) return 'na hora'
  if (min % 10080 === 0) return `${min / 10080} sem antes`
  if (min % 1440 === 0) return `${min / 1440}d antes`
  if (min % 60 === 0) return `${min / 60}h antes`
  return `${min} min antes`
}

export default function QuickAdd({ extra, placeholder, autoFocus }: { extra?: Partial<Demanda>; placeholder?: string; autoFocus?: boolean }) {
  const { criarRapido, filtro, setFiltro } = useStore()
  const [txt, setTxt] = useState('')
  const [foco, setFoco] = useState(false)
  const [pulso, setPulso] = useState(0)
  const ref = useRef<HTMLInputElement>(null)
  const p = useMemo(() => (txt.trim() ? interpretar(txt) : null), [txt])

  // atalho global: N ou Ctrl+K
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement
      const digitando = ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName) || alvo.isContentEditable
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key.toLowerCase() === 'n' && !digitando && !e.ctrlKey && !e.metaKey && !e.altKey)) {
        e.preventDefault()
        ref.current?.focus()
      }
    }
    addEventListener('keydown', h)
    return () => removeEventListener('keydown', h)
  }, [])

  const enviar = async () => {
    if (!txt.trim()) return
    const d = await criarRapido(txt, extra)
    if (d) {
      setTxt('')
      setPulso((x) => x + 1)
      const ref = d.inicio ?? d.prazo
      const destino = !ref ? 'entrada' : ehHoje(d) || new Date(ref) < new Date() ? 'hoje' : 'proximos'
      const longe = !!ref && new Date(ref).getTime() - Date.now() > 14 * 86400_000
      const nomes = { entrada: 'Entrada', hoje: 'Hoje', proximos: longe ? 'Próximos › Mais adiante' : 'Próximos' } as const
      const oculta = filtro !== 'todas' && filtro !== d.area
      toast.success(d.titulo, {
        description: (ref ? (d.inicio ? '📅 ' : '⏳ Prazo: ') + rotuloData(ref) + ' · ' : '') + 'em ' + nomes[destino] + (oculta ? ' · ' + AREA_INFO[d.area].label : ''),
        duration: 6000,
        action: {
          label: 'Ver',
          onClick: () => {
            if (oculta) setFiltro('todas')
            dispatchEvent(new CustomEvent('fluxo:ir', { detail: destino }))
          },
        },
      })
    }
  }

  // um 'tique' quando a frase ganha uma nova etiqueta (data, #, !...)
  const nEtiquetas = p ? [p.data, p.prioridade, p.projeto, p.area, p.importante || null, p.insistente || null].filter(Boolean).length : 0
  const antes = useRef(0)
  useEffect(() => {
    if (nEtiquetas > antes.current) som('toque')
    antes.current = nEtiquetas
  }, [nEtiquetas])

  const area = p?.area ?? extra?.area ?? (filtro !== 'todas' ? filtro : 'pessoal')
  const chips: { k: string; icon: React.ReactNode; txt: string; cor: string }[] = []
  if (p) {
    chips.push({ k: 'a', icon: <span>{AREA_INFO[area].emoji}</span>, txt: AREA_INFO[area].label, cor: AREA_INFO[area].cor })
    if (p.data) chips.push({ k: 'd', icon: <CalendarClock size={13} />, txt: rotuloData((p.temHora ? p.data : fimDoDia(p.data)).toISOString()), cor: '#8b5cf6' })
    if (p.prioridade) chips.push({ k: 'p', icon: <Flag size={13} />, txt: PRIORIDADE_INFO[p.prioridade].label, cor: PRIORIDADE_INFO[p.prioridade].cor })
    if (p.projeto) chips.push({ k: 'j', icon: <Hash size={13} />, txt: p.projeto, cor: '#10b981' })
    if (p.importante) chips.push({ k: 'i', icon: <Star size={13} />, txt: 'Importante', cor: '#f59e0b' })
    if (p.insistente) chips.push({ k: 's', icon: <BellRing size={13} />, txt: 'Alerta insistente', cor: '#f43f5e' })
    if (p.avisos.length) chips.push({ k: 'v', icon: <BellRing size={13} />, txt: 'Avisar ' + [...p.avisos, ...(p.avisos.includes(0) ? [] : [0])].map(rotuloAntes).join(', '), cor: '#0ea5e9' })
  }

  return (
    <div className="relative">
      <div className={`relative glass rounded-2xl shadow-card transition-all ${foco ? 'ring-4 ring-accent/15 border-accent/50' : ''}`}>
        {pulso > 0 && (
          <motion.span
            key={pulso}
            className="pointer-events-none absolute inset-0 rounded-2xl"
            style={{ background: 'linear-gradient(120deg, rgba(124,58,237,.35), rgba(6,182,212,.35))' }}
            initial={{ opacity: 1, scale: 1 }}
            animate={{ opacity: 0, scale: 1.03 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        )}
        <div className="flex items-center gap-3 px-4 py-3">
          <motion.div animate={{ rotate: foco ? 90 : 0 }} className="text-accent">
            {foco ? <Sparkles size={20} /> : <Plus size={20} />}
          </motion.div>
          <input
            ref={ref}
            autoFocus={autoFocus}
            value={txt}
            onChange={(e) => setTxt(e.target.value)}
            onFocus={() => setFoco(true)}
            onBlur={() => setFoco(false)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') enviar()
              if (e.key === 'Escape') { setTxt(''); ref.current?.blur() }
            }}
            placeholder={placeholder ?? 'Nova demanda… ex: "Enviar relatório sexta 14h #trabalho !alta"'}
            className="flex-1 bg-transparent text-[15px] placeholder:text-muted/70 min-w-0"
          />
          <AnimatePresence>
            {txt.trim() && (
              <motion.button
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                whileTap={{ scale: 0.9 }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={enviar}
                className="btn-grad text-white rounded-xl px-3 py-1.5 text-sm font-bold flex items-center gap-1.5"
              >
                Criar <CornerDownLeft size={14} />
              </motion.button>
            )}
          </AnimatePresence>
          {!txt && !foco && <kbd className="hidden md:block text-[11px] text-muted border border-line rounded-md px-1.5 py-0.5">N</kbd>}
        </div>
        <AnimatePresence initial={false}>
          {chips.length > 0 && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap gap-1.5 px-4 pb-3">
                <AnimatePresence>
                  {chips.map((c) => (
                    <motion.span
                      layout
                      key={c.k + c.txt}
                      initial={{ scale: 0.5, opacity: 0, y: 6 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                      className="inline-flex items-center gap-1 text-xs font-bold rounded-full px-2.5 py-1"
                      style={{ color: c.cor, background: `color-mix(in srgb, ${c.cor} 14%, transparent)` }}
                    >
                      {c.icon} {c.txt}
                    </motion.span>
                  ))}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {foco && !txt && pulso === 0 && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute z-30 left-0 right-0 mt-2 glass rounded-2xl p-3 text-xs text-muted shadow-card"
          >
            <div className="font-bold text-ink mb-1.5">Dicas de escrita rápida</div>
            <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1">
              <span><b className="text-ink">amanhã 15h</b>, <b className="text-ink">sexta</b>, <b className="text-ink">dia 20</b>, <b className="text-ink">10/01</b></span>
              <span><b className="text-ink">daqui a 2 horas</b>, <b className="text-ink">em 3 dias</b></span>
              <span><b className="text-ink">#trabalho</b> / <b className="text-ink">#pessoal</b> / <b className="text-ink">#projeto</b></span>
              <span><b className="text-ink">!urgente !alta !media !baixa</b> (ou !1–!4)</span>
              <span><b className="text-ink">*</b> importante</span>
              <span><b className="text-ink">!!</b> alerta insistente 🔔</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
