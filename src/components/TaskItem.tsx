import { useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useTransform } from 'motion/react'
import { Bell, BellRing, CalendarDays, Check as CheckIcon, Flag, ListChecks, Repeat, Star, Trash2 } from 'lucide-react'
import { Check, comemorar } from './ui'
import { useStore } from '../lib/store'
import { atrasada, rotuloData } from '../lib/datas'
import { som } from '../lib/sons'
import { AREA_INFO, PRIORIDADE_INFO, type Demanda } from '../lib/types'

export function TaskItem({ d, compacto = false }: { d: Demanda; compacto?: boolean }) {
  const { alternarConcluida, excluir, abrirEditor, projetos, lembretes } = useStore()
  const [feitoLocal, setFeitoLocal] = useState<boolean | null>(null)
  const feito = feitoLocal ?? d.status === 'feito'
  const x = useMotionValue(0)
  const fundoVerde = useTransform(x, [0, 110], [0, 1])
  const fundoVermelho = useTransform(x, [-110, 0], [1, 0])
  const iconeEscala = useTransform(x, [-110, -40, 0, 40, 110], [1.2, 0.7, 0.5, 0.7, 1.2])
  const checkRef = useRef<HTMLDivElement>(null)
  const arrastou = useRef(false)

  const projeto = projetos.find((p) => p.id === d.projeto_id)
  const lems = lembretes.filter((l) => l.demanda_id === d.id && !l.confirmado)
  const insistente = lems.some((l) => l.insistente)
  const late = atrasada(d)
  const subFeitas = d.subtarefas.filter((s) => s.feito).length
  const corPrio = PRIORIDADE_INFO[d.prioridade].cor

  const concluir = () => {
    const vai = !feito
    setFeitoLocal(vai)
    som(vai ? 'concluir' : 'reabrir')
    if (vai) comemorar(checkRef.current)
    setTimeout(async () => {
      await alternarConcluida(d.id, true)
      setFeitoLocal(null)
    }, vai ? 520 : 0)
  }

  return (
    <div className="relative rounded-2xl overflow-hidden">
      {/* Fundos revelados ao arrastar */}
      <motion.div style={{ opacity: fundoVerde }} className="absolute inset-0 bg-emerald-500 flex items-center pl-5 text-white">
        <motion.span style={{ scale: iconeEscala }}><CheckIcon size={22} strokeWidth={3} /></motion.span>
      </motion.div>
      <motion.div style={{ opacity: fundoVermelho }} className="absolute inset-0 bg-rose-500 flex items-center justify-end pr-5 text-white">
        <motion.span style={{ scale: iconeEscala }}><Trash2 size={20} /></motion.span>
      </motion.div>

      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.55}
        dragSnapToOrigin
        style={{ x }}
        onDragStart={() => { arrastou.current = true; som('pegar') }}
        onDragEnd={(_, info) => {
          if (info.offset.x > 110) concluir()
          else if (info.offset.x < -110) excluir(d.id)
          setTimeout(() => (arrastou.current = false), 50)
        }}
        onClick={() => !arrastou.current && abrirEditor(d)}
        whileHover={{ y: -1 }}
        className={`group relative glass rounded-2xl flex items-start gap-3 cursor-pointer select-none hover:shadow-card transition-shadow ${compacto ? 'px-3 py-2.5' : 'px-4 py-3'}`}
      >
        <span className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full" style={{ background: AREA_INFO[d.area].cor }} />
        <div ref={checkRef} className="pt-0.5">
          <Check feito={feito} cor={d.prioridade < 4 ? corPrio : AREA_INFO[d.area].cor} onClick={concluir} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="relative inline-block max-w-full">
            <span className={`font-semibold leading-snug break-words transition-colors duration-300 ${feito ? 'text-muted' : ''}`}>
              {d.titulo}
            </span>
            <motion.span
              className="absolute left-0 top-1/2 h-[2px] bg-muted rounded-full"
              initial={false}
              animate={{ width: feito ? '100%' : '0%' }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
            />
          </div>
          {!compacto && d.notas && <p className="text-xs text-muted line-clamp-1 mt-0.5">{d.notas}</p>}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs font-semibold text-muted">
            {(d.inicio || d.prazo) && (
              <span className={`inline-flex items-center gap-1 ${late ? 'text-rose-500' : ''}`}>
                <CalendarDays size={12} /> {rotuloData(d.inicio ?? d.prazo)}{late && ' · atrasada'}
              </span>
            )}
            {projeto && (
              <span className="inline-flex items-center gap-1" style={{ color: projeto.cor }}>
                <span className="size-1.5 rounded-full" style={{ background: projeto.cor }} /> {projeto.nome}
              </span>
            )}
            {d.prioridade < 4 && (
              <span className="inline-flex items-center gap-1" style={{ color: corPrio }}>
                <Flag size={12} /> {PRIORIDADE_INFO[d.prioridade].label}
              </span>
            )}
            {d.importante && <Star size={12} className="text-amber-500 fill-amber-500" />}
            {d.subtarefas.length > 0 && (
              <span className="inline-flex items-center gap-1"><ListChecks size={12} /> {subFeitas}/{d.subtarefas.length}</span>
            )}
            {lems.length > 0 && (insistente
              ? <BellRing size={12} className="text-rose-500" />
              : <Bell size={12} />)}
            {d.recorrencia && <Repeat size={12} />}
          </div>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); excluir(d.id) }}
          className="opacity-0 group-hover:opacity-100 transition-opacity text-muted hover:text-rose-500 p-1 hidden md:block"
          aria-label="Excluir"
        >
          <Trash2 size={16} />
        </button>
      </motion.div>
    </div>
  )
}

export function ListaDemandas({ itens, compacto }: { itens: Demanda[]; compacto?: boolean }) {
  return (
    <motion.ul className="flex flex-col gap-2" initial="hidden" animate="show"
      variants={{ show: { transition: { staggerChildren: 0.04 } } }}>
      <AnimatePresence initial={false} mode="popLayout">
        {itens.map((d) => (
          <motion.li
            key={d.id}
            layout
            variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 60, scale: 0.95, transition: { duration: 0.22 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          >
            <TaskItem d={d} compacto={compacto} />
          </motion.li>
        ))}
      </AnimatePresence>
    </motion.ul>
  )
}

export function ordenar(a: Demanda, b: Demanda) {
  const ra = a.inicio ?? a.prazo
  const rb = b.inicio ?? b.prazo
  if (ra && rb && ra !== rb) return ra.localeCompare(rb)
  if (ra && !rb) return -1
  if (!ra && rb) return 1
  if (a.prioridade !== b.prioridade) return a.prioridade - b.prioridade
  return a.criada_em.localeCompare(b.criada_em)
}
