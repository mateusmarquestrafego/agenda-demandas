import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import FullCalendar from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/daygrid'
import timeGridPlugin from '@fullcalendar/timegrid'
import interactionPlugin, { Draggable } from '@fullcalendar/interaction'
import ptBr from '@fullcalendar/core/locales/pt-br'
import type { EventInput } from '@fullcalendar/core'
import { GripVertical, MousePointerClick } from 'lucide-react'
import { useStore } from '../lib/store'
import { AREA_INFO, PRIORIDADE_INFO, novaDemanda } from '../lib/types'
import { Cabecalho } from './Proximos'
import { FiltroAreas } from '../components/ui'
import { fmt, rotuloData } from '../lib/datas'
import { som } from '../lib/sons'

export default function Agenda() {
  const { visiveis, projetos, agendar, salvar, abrirEditor, filtro } = useStore()
  const listaRef = useRef<HTMLDivElement>(null)
  const [estreito, setEstreito] = useState(() => innerWidth < 768)

  useEffect(() => {
    const r = () => setEstreito(innerWidth < 768)
    addEventListener('resize', r)
    return () => removeEventListener('resize', r)
  }, [])

  const semHorario = useMemo(
    () => visiveis.filter((d) => d.status !== 'feito' && !d.inicio).sort((a, b) => a.prioridade - b.prioridade),
    [visiveis],
  )

  // permite arrastar da lista lateral para o calendário
  useEffect(() => {
    if (!listaRef.current) return
    const dr = new Draggable(listaRef.current, {
      itemSelector: '[data-arrastavel]',
      eventData: (el) => ({
        id: el.getAttribute('data-id')!,
        title: el.getAttribute('data-titulo')!,
        duration: { minutes: Number(el.getAttribute('data-dur')) },
        create: false,
      }),
    })
    return () => dr.destroy()
  }, [])

  const eventos: EventInput[] = useMemo(() => visiveis.flatMap<EventInput>((d) => {
    const proj = projetos.find((p) => p.id === d.projeto_id)
    const cor = proj?.cor ?? AREA_INFO[d.area].cor
    const base = {
      id: d.id,
      title: `${d.prioridade === 1 ? '🔥 ' : ''}${d.titulo}`,
      backgroundColor: cor,
      borderColor: d.prioridade < 3 ? PRIORIDADE_INFO[d.prioridade].cor : cor,
      classNames: d.status === 'feito' ? ['feito'] : [],
    }
    if (d.inicio) {
      const ini = new Date(d.inicio)
      return [{ ...base, start: ini, end: new Date(ini.getTime() + d.duracao_min * 60_000) }]
    }
    if (d.prazo) return [{ ...base, start: fmt(d.prazo, 'yyyy-MM-dd'), allDay: true, title: `⏳ ${base.title}` }]
    return []
  }), [visiveis, projetos])

  const achar = (id: string) => visiveis.find((x) => x.id === id)

  return (
    <div>
      <Cabecalho titulo="Agenda" sub="Arraste demandas para um horário, estique para mudar a duração, clique no vazio para criar.">
        <FiltroAreas compacto />
      </Cabecalho>

      <div className="grid lg:grid-cols-[1fr_280px] gap-5">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-3xl p-3 md:p-4 shadow-card min-w-0">
          <FullCalendar
            key={estreito ? 'm' : 'd'}
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
            locale={ptBr}
            initialView={estreito ? 'timeGridDay' : 'timeGridWeek'}
            headerToolbar={estreito
              ? { left: 'prev,next', center: 'title', right: 'timeGridDay,dayGridMonth' }
              : { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' }}
            height={estreito ? 620 : 'calc(100vh - 230px)'}
            nowIndicator
            editable
            droppable
            selectable
            selectMirror
            dayMaxEvents={3}
            slotMinTime="06:00:00"
            slotMaxTime="24:00:00"
            scrollTime="08:00:00"
            allDayText="Prazo"
            events={eventos}
            eventClick={(i) => { const d = achar(i.event.id); if (d) abrirEditor(d) }}
            eventDragStart={() => som('pegar')}
            eventResizeStart={() => som('pegar')}
            eventDrop={(i) => {
              som('soltar')
              const d = achar(i.event.id)
              if (!d) return
              if (i.event.allDay) salvar({ ...d, inicio: null, prazo: new Date(`${i.event.startStr}T23:59`).toISOString() })
              else agendar(d.id, i.event.start!, d.inicio ? undefined : 60)
            }}
            eventResize={(i) => {
              som('soltar')
              const ini = i.event.start!, fim = i.event.end!
              agendar(i.event.id, ini, Math.max(15, Math.round((fim.getTime() - ini.getTime()) / 60_000)))
            }}
            eventReceive={(i) => {
              som('soltar')
              const id = i.event.id
              const ini = i.event.start!
              const allDay = i.event.allDay
              i.event.remove()
              const d = achar(id)
              if (!d) return
              if (allDay) salvar({ ...d, prazo: new Date(`${i.event.startStr}T23:59`).toISOString(), status: d.status === 'inbox' ? 'a_fazer' : d.status })
              else agendar(id, ini)
            }}
            select={(i) => {
              i.view.calendar.unselect()
              const area = filtro === 'todas' ? 'pessoal' : filtro
              if (i.allDay) {
                abrirEditor(novaDemanda({ area, status: 'a_fazer', prazo: new Date(`${i.startStr}T23:59`).toISOString() }))
              } else {
                abrirEditor(novaDemanda({
                  area, status: 'a_fazer', inicio: i.start.toISOString(), prazo: i.start.toISOString(),
                  duracao_min: Math.round((i.end.getTime() - i.start.getTime()) / 60_000),
                }))
              }
            }}
            eventContent={(arg) => (
              <div className="px-1 py-0.5 overflow-hidden leading-tight">
                {!arg.event.allDay && <div className="text-[10px] opacity-80">{arg.timeText}</div>}
                <div className="truncate">{arg.event.title}</div>
              </div>
            )}
          />
        </motion.div>

        <motion.aside initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}
          className="glass rounded-3xl p-4 shadow-card h-fit lg:sticky lg:top-6">
          <div className="flex items-center gap-2 mb-1">
            <MousePointerClick size={16} className="text-accent" />
            <h3 className="font-bold">Sem horário</h3>
            <span className="ml-auto text-xs font-bold bg-surface-2 rounded-full px-2 py-0.5 text-muted">{semHorario.length}</span>
          </div>
          <p className="text-xs text-muted mb-3">Arraste para a agenda para reservar um bloco de tempo.</p>
          <div ref={listaRef} className="grid gap-2 max-h-[60vh] overflow-y-auto scroll-fino pr-1">
            <AnimatePresence initial={false}>
              {semHorario.map((d) => (
                <motion.div
                  key={d.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  data-arrastavel
                  data-id={d.id}
                  data-titulo={d.titulo}
                  data-dur={d.duracao_min || 60}
                  whileHover={{ x: 3 }}
                  className="flex items-center gap-2 rounded-xl px-2.5 py-2 bg-surface-2 cursor-grab active:cursor-grabbing border-l-4"
                  style={{ borderLeftColor: AREA_INFO[d.area].cor }}
                  onDoubleClick={() => abrirEditor(d)}
                >
                  <GripVertical size={14} className="text-muted shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{d.titulo}</div>
                    <div className="text-[11px] text-muted">
                      {d.prazo ? `Prazo: ${rotuloData(d.prazo)}` : 'Sem prazo'} · {d.duracao_min} min
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {!semHorario.length && <div className="text-sm text-muted text-center py-6">Tudo agendado ✨</div>}
          </div>
        </motion.aside>
      </div>
    </div>
  )
}
