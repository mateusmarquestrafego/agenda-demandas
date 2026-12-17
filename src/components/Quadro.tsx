import { useState, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import {
  DndContext, DragOverlay, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core'
import type { Demanda } from '../lib/types'
import { AREA_INFO, PRIORIDADE_INFO } from '../lib/types'
import { atrasada, rotuloData } from '../lib/datas'
import { useStore } from '../lib/store'
import { Check, comemorar } from './ui'
import { CalendarDays, ListChecks, Star } from 'lucide-react'
import { som } from '../lib/sons'

export interface Coluna {
  id: string
  titulo: string
  cor: string
  icone?: ReactNode
  descricao?: string
  itens: Demanda[]
}

/** Quadro genérico com arrastar-e-soltar (usado no Kanban e na Matriz). */
export function Quadro({ colunas, aoSoltar, classe }: { colunas: Coluna[]; aoSoltar: (demandaId: string, colunaId: string) => void; classe: string }) {
  const [ativo, setAtivo] = useState<Demanda | null>(null)
  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
  )
  const todas = colunas.flatMap((c) => c.itens)
  return (
    <DndContext
      sensors={sensores}
      onDragStart={(e) => { som('pegar'); setAtivo(todas.find((d) => d.id === e.active.id) ?? null) }}
      onDragCancel={() => setAtivo(null)}
      onDragEnd={(e) => {
        setAtivo(null)
        if (e.over) {
          som('soltar')
          aoSoltar(String(e.active.id), String(e.over.id))
        }
      }}
    >
      <div className={classe}>
        {colunas.map((c, i) => <ColunaView key={c.id} c={c} i={i} />)}
      </div>
      <DragOverlay dropAnimation={{ duration: 220, easing: 'cubic-bezier(.16,1,.3,1)' }}>
        {ativo && (
          <motion.div initial={{ rotate: 0, scale: 1 }} animate={{ rotate: 3, scale: 1.05 }} className="shadow-2xl rounded-2xl">
            <Cartao d={ativo} />
          </motion.div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

function ColunaView({ c, i }: { c: Coluna; i: number }) {
  const { isOver, setNodeRef } = useDroppable({ id: c.id })
  return (
    <motion.div
      ref={setNodeRef}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0, scale: isOver ? 1.015 : 1 }}
      transition={{ delay: i * 0.05, type: 'spring', stiffness: 300, damping: 28 }}
      className="glass rounded-3xl p-3 flex flex-col min-h-48 transition-colors"
      style={isOver ? { borderColor: c.cor, background: `color-mix(in srgb, ${c.cor} 10%, var(--surface))` } : undefined}
    >
      <div className="flex items-center gap-2 px-1 pb-2">
        <span className="size-2.5 rounded-full" style={{ background: c.cor, boxShadow: `0 0 12px ${c.cor}` }} />
        {c.icone}
        <h3 className="font-bold">{c.titulo}</h3>
        <motion.span key={c.itens.length} initial={{ scale: 1.5 }} animate={{ scale: 1 }}
          className="ml-auto text-xs font-bold rounded-full px-2 py-0.5" style={{ color: c.cor, background: `color-mix(in srgb, ${c.cor} 14%, transparent)` }}>
          {c.itens.length}
        </motion.span>
      </div>
      {c.descricao && <p className="text-xs text-muted px-1 -mt-1 mb-2">{c.descricao}</p>}
      <div className="flex flex-col gap-2 flex-1 overflow-y-auto scroll-fino max-h-[65vh] pr-0.5">
        <AnimatePresence initial={false}>
          {c.itens.map((d) => <Arrastavel key={d.id} d={d} />)}
        </AnimatePresence>
        {!c.itens.length && (
          <div className="flex-1 grid place-items-center text-xs text-muted border-2 border-dashed border-line rounded-2xl py-6">
            Solte aqui
          </div>
        )}
      </div>
    </motion.div>
  )
}

function Arrastavel({ d }: { d: Demanda }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: d.id })
  return (
    <motion.div
      ref={setNodeRef}
      layout
      layoutId={`card-${d.id}`}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: isDragging ? 0.3 : 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
      {...attributes}
      {...listeners}
      className="touch-none"
    >
      <Cartao d={d} />
    </motion.div>
  )
}

export function Cartao({ d }: { d: Demanda }) {
  const { abrirEditor, alternarConcluida, projetos } = useStore()
  const proj = projetos.find((p) => p.id === d.projeto_id)
  const late = atrasada(d)
  return (
    <div onClick={() => abrirEditor(d)}
      className="relative bg-bg/70 dark:bg-surface-2/80 border border-line rounded-2xl p-3 cursor-grab active:cursor-grabbing hover:shadow-card transition-shadow">
      <div className="flex items-start gap-2.5">
        <Check feito={d.status === 'feito'} cor={AREA_INFO[d.area].cor} tamanho={18}
          onClick={(e) => { if (d.status !== 'feito') comemorar(e.currentTarget as Element); alternarConcluida(d.id) }} />
        <div className="min-w-0 flex-1">
          <div className={`text-sm font-semibold leading-snug ${d.status === 'feito' ? 'line-through text-muted' : ''}`}>{d.titulo}</div>
          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] font-semibold text-muted">
            <span>{AREA_INFO[d.area].emoji}</span>
            {(d.inicio || d.prazo) && <span className={`inline-flex items-center gap-1 ${late ? 'text-rose-500' : ''}`}><CalendarDays size={11} />{rotuloData(d.inicio ?? d.prazo)}</span>}
            {proj && <span style={{ color: proj.cor }}>#{proj.nome}</span>}
            {d.subtarefas.length > 0 && <span className="inline-flex items-center gap-1"><ListChecks size={11} />{d.subtarefas.filter((s) => s.feito).length}/{d.subtarefas.length}</span>}
            {d.importante && <Star size={11} className="text-amber-500 fill-amber-500" />}
          </div>
        </div>
        {d.prioridade < 4 && <span className="size-2 rounded-full mt-1.5 shrink-0" style={{ background: PRIORIDADE_INFO[d.prioridade].cor }} title={PRIORIDADE_INFO[d.prioridade].label} />}
      </div>
    </div>
  )
}
