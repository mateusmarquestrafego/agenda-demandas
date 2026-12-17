import { animate, motion, useMotionValue, useTransform, AnimatePresence } from 'motion/react'
import { useEffect, type ReactNode } from 'react'
import confetti from 'canvas-confetti'
import { useStore, type FiltroArea } from '../lib/store'
import { AREA_INFO } from '../lib/types'
import { som } from '../lib/sons'

/** Explosão de confete saindo do elemento clicado. */
export function comemorar(el?: Element | null, intenso = false) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const r = el?.getBoundingClientRect()
  const origin = r
    ? { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight }
    : { x: 0.5, y: 0.6 }
  confetti({
    particleCount: intenso ? 140 : 36,
    spread: intenso ? 100 : 60,
    startVelocity: intenso ? 45 : 22,
    scalar: intenso ? 1 : 0.7,
    ticks: intenso ? 200 : 90,
    origin,
    colors: ['#8b5cf6', '#06b6d4', '#d946ef', '#22c55e', '#f59e0b'],
    disableForReducedMotion: true,
  })
}

/** Checkbox circular com o "check" sendo desenhado. */
export function Check({ feito, cor, onClick, tamanho = 22 }: { feito: boolean; cor: string; onClick: (e: React.MouseEvent) => void; tamanho?: number }) {
  return (
    <motion.button
      type="button"
      aria-label={feito ? 'Reabrir' : 'Concluir'}
      onClick={(e) => { e.stopPropagation(); onClick(e) }}
      whileTap={{ scale: 0.8 }}
      whileHover={{ scale: 1.1 }}
      className="relative shrink-0 rounded-full grid place-items-center"
      style={{ width: tamanho, height: tamanho, border: `2px solid ${cor}` }}
    >
      <motion.span
        className="absolute inset-0 rounded-full"
        style={{ background: cor }}
        initial={false}
        animate={{ scale: feito ? 1 : 0, opacity: feito ? 1 : 0 }}
        transition={{ type: 'spring', stiffness: 500, damping: 25 }}
      />
      <svg viewBox="0 0 24 24" className="relative" style={{ width: tamanho * 0.62, height: tamanho * 0.62 }}>
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          fill="none"
          stroke="#fff"
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: feito ? 1 : 0 }}
          transition={{ duration: 0.3, delay: feito ? 0.08 : 0 }}
        />
      </svg>
    </motion.button>
  )
}

/** Número que "conta" até o valor. */
export function Contador({ valor, className }: { valor: number; className?: string }) {
  const mv = useMotionValue(0)
  const txt = useTransform(mv, (v) => Math.round(v).toString())
  useEffect(() => {
    const c = animate(mv, valor, { duration: 0.9, ease: [0.16, 1, 0.3, 1] })
    return c.stop
  }, [valor])
  return <motion.span className={className}>{txt}</motion.span>
}

/** Anel de progresso animado. */
export function Anel({ pct, tam = 120, espessura = 10, children }: { pct: number; tam?: number; espessura?: number; children?: ReactNode }) {
  const r = (tam - espessura) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative grid place-items-center" style={{ width: tam, height: tam }}>
      <svg width={tam} height={tam} className="-rotate-90">
        <defs>
          <linearGradient id="anel-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8b5cf6" />
            <stop offset="1" stopColor="#06b6d4" />
          </linearGradient>
        </defs>
        <circle cx={tam / 2} cy={tam / 2} r={r} stroke="var(--border)" strokeWidth={espessura} fill="none" />
        <motion.circle
          cx={tam / 2} cy={tam / 2} r={r} stroke="url(#anel-g)" strokeWidth={espessura} fill="none" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(1, pct)) }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}

/** Seletor Tudo / Pessoal / Profissional com pílula deslizante. */
export function FiltroAreas({ compacto = false }: { compacto?: boolean }) {
  const { filtro, setFiltro } = useStore()
  const ops: { v: FiltroArea; label: string }[] = [
    { v: 'todas', label: compacto ? 'Tudo' : '✨ Tudo' },
    { v: 'pessoal', label: `${AREA_INFO.pessoal.emoji} ${compacto ? '' : 'Pessoal'}` },
    { v: 'profissional', label: `${AREA_INFO.profissional.emoji} ${compacto ? '' : 'Profissional'}` },
  ]
  return (
    <div className="glass inline-flex rounded-full p-1 text-sm font-semibold">
      {ops.map((o) => (
        <button key={o.v} onClick={() => { if (filtro !== o.v) som('filtro'); setFiltro(o.v) }} className="relative px-3 py-1.5 rounded-full">
          {filtro === o.v && (
            <motion.span
              layoutId="filtro-pilula"
              className="absolute inset-0 rounded-full"
              style={{ background: o.v === 'todas' ? 'linear-gradient(120deg,#7c3aed,#06b6d4)' : AREA_INFO[o.v as 'pessoal'].cor }}
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            />
          )}
          <span className={`relative transition-colors ${filtro === o.v ? 'text-white' : 'text-muted'}`}>{o.label}</span>
        </button>
      ))}
    </div>
  )
}

export function Vazio({ emoji, titulo, texto }: { emoji: string; titulo: string; texto?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center text-center py-14 px-6"
    >
      <motion.div
        className="text-6xl mb-4"
        animate={{ y: [0, -10, 0], rotate: [0, -6, 6, 0] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
      >
        {emoji}
      </motion.div>
      <div className="font-bold text-lg">{titulo}</div>
      {texto && <div className="text-muted text-sm mt-1 max-w-xs">{texto}</div>}
    </motion.div>
  )
}

export function Secao({ titulo, contagem, cor, children, acao }: { titulo: string; contagem?: number; cor?: string; children: ReactNode; acao?: ReactNode }) {
  return (
    <section className="mb-7">
      <div className="flex items-center gap-2 mb-2.5 px-1">
        {cor && <span className="size-2 rounded-full" style={{ background: cor }} />}
        <h3 className="text-sm font-bold uppercase tracking-wider text-muted">{titulo}</h3>
        <AnimatePresence>
          {contagem !== undefined && (
            <motion.span key={contagem} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
              className="text-xs font-bold bg-surface-2 text-muted rounded-full px-2 py-0.5">
              {contagem}
            </motion.span>
          )}
        </AnimatePresence>
        <div className="ml-auto">{acao}</div>
      </div>
      {children}
    </section>
  )
}

export const transicaoPagina = {
  initial: { opacity: 0, y: 14, filter: 'blur(4px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  exit: { opacity: 0, y: -10, filter: 'blur(4px)' },
  transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] as const },
}
