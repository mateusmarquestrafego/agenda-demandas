import { useEffect, useState } from 'react'
import { AnimatePresence, motion, Reorder } from 'motion/react'
import { format } from 'date-fns'
import { Bell, BellRing, CalendarClock, Clock, GripVertical, Plus, Repeat, Star, Trash2, X } from 'lucide-react'
import { useStore } from '../lib/store'
import {
  AREA_INFO, PRIORIDADE_INFO, STATUS_LABEL, uid,
  type Area, type Demanda, type Lembrete, type Prioridade, type Recorrencia, type Status,
} from '../lib/types'
import { REC_LABEL, fmt } from '../lib/datas'
import { Check } from './ui'
import { som } from '../lib/sons'

const paraInput = (iso: string | null) => (iso ? format(new Date(iso), "yyyy-MM-dd'T'HH:mm") : '')
const deInput = (v: string) => (v ? new Date(v).toISOString() : null)

const PRESETS = [
  { label: 'Na hora', min: 0 },
  { label: '5 min antes', min: 5 },
  { label: '15 min antes', min: 15 },
  { label: '30 min antes', min: 30 },
  { label: '1 h antes', min: 60 },
  { label: '1 dia antes', min: 1440 },
]

export default function Editor() {
  const { editando, abrirEditor } = useStore()
  return (
    <AnimatePresence>
      {editando && <Painel key={editando.id} original={editando} fechar={() => abrirEditor(null)} />}
    </AnimatePresence>
  )
}

function Painel({ original, fechar }: { original: Demanda; fechar: () => void }) {
  const { salvar, excluir, projetos, lembretes, definirLembretes, demandas } = useStore()
  const existe = demandas.some((x) => x.id === original.id)
  const [d, setD] = useState<Demanda>(original)
  const [lems, setLems] = useState<Lembrete[]>(() => lembretes.filter((l) => l.demanda_id === original.id))
  const [novaSub, setNovaSub] = useState('')
  const [lemCustom, setLemCustom] = useState('')
  const set = <K extends keyof Demanda>(k: K, v: Demanda[K]) => setD((x) => ({ ...x, [k]: v }))
  const ref = d.inicio ?? d.prazo
  const semHora = !!d.prazo && fmt(d.prazo, 'HH:mm') === '23:59'

  const sair = () => { som('fechar'); fechar() }
  useEffect(() => { som('abrir') }, [])

  const guardar = async () => {
    if (!d.titulo.trim()) return sair()
    som('salvar')
    let final = { ...d, titulo: d.titulo.trim() }
    if (final.status === 'inbox' && (final.prazo || final.inicio)) final.status = 'a_fazer'
    if (final.status === 'feito' && !final.concluida_em) final.concluida_em = new Date().toISOString()
    if (final.status !== 'feito') final.concluida_em = null
    // se a data mudou, desloca os lembretes pendentes junto
    const refAntes = original.inicio ?? original.prazo
    const refDepois = final.inicio ?? final.prazo
    let lista = lems
    if (refAntes && refDepois && refAntes !== refDepois) {
      const delta = new Date(refDepois).getTime() - new Date(refAntes).getTime()
      lista = lems.map((l) => (l.confirmado ? l : { ...l, enviado_em: null, quando: new Date(new Date(l.quando).getTime() + delta).toISOString() }))
    }
    await salvar(final)
    await definirLembretes(final.id, lista)
    fechar()
  }

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') sair()
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) guardar()
    }
    addEventListener('keydown', h)
    return () => removeEventListener('keydown', h)
  })

  const addLembrete = (quando: Date) => {
    if (lems.some((l) => Math.abs(new Date(l.quando).getTime() - quando.getTime()) < 60_000)) return
    som('toque')
    setLems((l) => [...l, {
      id: uid(), demanda_id: d.id, quando: quando.toISOString(), insistente: false, intervalo_min: 5,
      enviado_em: null, confirmado: false,
    }].sort((a, b) => a.quando.localeCompare(b.quando)))
  }

  return (
    <motion.div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" initial="a" animate="b" exit="a">
      <motion.div
        variants={{ a: { opacity: 0 }, b: { opacity: 1 } }}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={guardar}
      />
      <motion.div
        variants={{ a: { opacity: 0, y: 60, scale: 0.97 }, b: { opacity: 1, y: 0, scale: 1 } }}
        transition={{ type: 'spring', stiffness: 380, damping: 34 }}
        className="relative w-full md:max-w-2xl max-h-[92vh] overflow-y-auto scroll-fino bg-bg md:rounded-3xl rounded-t-3xl border border-line shadow-2xl"
      >
        <div className="md:hidden mx-auto mt-2 h-1.5 w-12 rounded-full bg-line" />
        <div className="sticky top-0 z-10 bg-bg/90 backdrop-blur flex items-center gap-3 px-5 pt-4 pb-3 border-b border-line">
          <Check feito={d.status === 'feito'} cor={AREA_INFO[d.area].cor}
            onClick={() => { som(d.status === 'feito' ? 'reabrir' : 'concluir'); set('status', d.status === 'feito' ? 'a_fazer' : 'feito') }} tamanho={26} />
          <input
            autoFocus={!original.titulo}
            value={d.titulo}
            onChange={(e) => set('titulo', e.target.value)}
            placeholder="Título da demanda"
            className="flex-1 bg-transparent text-xl font-bold min-w-0"
          />
          <button onClick={sair} className="text-muted hover:text-ink p-1.5 rounded-lg hover:bg-surface-2" aria-label="Fechar"><X size={20} /></button>
        </div>

        <div className="p-5 grid gap-5">
          {/* Área */}
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(AREA_INFO) as Area[]).map((a) => (
              <motion.button key={a} whileTap={{ scale: 0.96 }} onClick={() => set('area', a)}
                className="relative rounded-xl py-2.5 font-bold text-sm border border-line overflow-hidden">
                {d.area === a && <motion.span layoutId="ed-area" className="absolute inset-0" style={{ background: AREA_INFO[a].cor }} />}
                <span className={`relative ${d.area === a ? 'text-white' : 'text-muted'}`}>{AREA_INFO[a].emoji} {AREA_INFO[a].label}</span>
              </motion.button>
            ))}
          </div>

          {/* Prioridade */}
          <div>
            <Rotulo>Prioridade</Rotulo>
            <div className="flex gap-2 flex-wrap">
              {([1, 2, 3, 4] as Prioridade[]).map((p) => (
                <motion.button key={p} whileTap={{ scale: 0.93 }} onClick={() => set('prioridade', p)}
                  className="rounded-full px-3 py-1.5 text-sm font-bold border transition-colors"
                  style={d.prioridade === p
                    ? { background: PRIORIDADE_INFO[p].cor, color: '#fff', borderColor: PRIORIDADE_INFO[p].cor }
                    : { color: PRIORIDADE_INFO[p].cor, borderColor: 'var(--border)' }}>
                  {PRIORIDADE_INFO[p].label}
                </motion.button>
              ))}
              <motion.button whileTap={{ scale: 0.93 }} onClick={() => set('importante', !d.importante)}
                className={`rounded-full px-3 py-1.5 text-sm font-bold border border-line inline-flex items-center gap-1 ${d.importante ? 'bg-amber-500 text-white border-amber-500' : 'text-amber-500'}`}>
                <motion.span animate={{ rotate: d.importante ? 360 : 0 }}><Star size={14} className={d.importante ? 'fill-white' : ''} /></motion.span> Importante
              </motion.button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Rotulo>Status</Rotulo>
              <select className="campo" value={d.status} onChange={(e) => set('status', e.target.value as Status)}>
                {(Object.keys(STATUS_LABEL) as Status[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
            </div>
            <div>
              <Rotulo>Projeto</Rotulo>
              <select className="campo" value={d.projeto_id ?? ''} onChange={(e) => set('projeto_id', e.target.value || null)}>
                <option value="">Sem projeto</option>
                {projetos.map((p) => <option key={p.id} value={p.id}>{AREA_INFO[p.area].emoji} {p.nome}</option>)}
              </select>
            </div>
          </div>

          {/* Datas */}
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Rotulo icon={<CalendarClock size={14} />}>Prazo</Rotulo>
              <input type={semHora ? 'date' : 'datetime-local'} className="campo"
                value={semHora ? fmt(d.prazo!, 'yyyy-MM-dd') : paraInput(d.prazo)}
                onChange={(e) => {
                  if (!e.target.value) return set('prazo', null)
                  set('prazo', semHora ? new Date(`${e.target.value}T23:59`).toISOString() : deInput(e.target.value))
                }} />
              <label className="flex items-center gap-2 text-xs text-muted mt-1.5 font-semibold cursor-pointer">
                <input type="checkbox" checked={semHora} disabled={!d.prazo}
                  onChange={(e) => {
                    const base = new Date(d.prazo!)
                    e.target.checked ? base.setHours(23, 59, 0, 0) : base.setHours(18, 0, 0, 0)
                    set('prazo', base.toISOString())
                  }} /> Dia inteiro (sem horário)
              </label>
            </div>
            <div>
              <Rotulo icon={<Clock size={14} />}>Horário na agenda</Rotulo>
              <div className="flex gap-2">
                <input type="datetime-local" className="campo" value={paraInput(d.inicio)} onChange={(e) => set('inicio', deInput(e.target.value))} />
                <select className="campo !w-28" value={d.duracao_min} onChange={(e) => set('duracao_min', Number(e.target.value))}>
                  {[15, 30, 45, 60, 90, 120, 180, 240].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div>
            <Rotulo icon={<Repeat size={14} />}>Repetir</Rotulo>
            <div className="flex gap-2 flex-wrap">
              {([null, 'diaria', 'dias_uteis', 'semanal', 'mensal'] as Recorrencia[]).map((r) => (
                <motion.button key={r ?? 'nao'} whileTap={{ scale: 0.93 }} onClick={() => set('recorrencia', r)}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold border border-line transition-colors ${d.recorrencia === r ? 'bg-accent text-white border-accent' : 'text-muted'}`}>
                  {r ? REC_LABEL[r] : 'Não repete'}
                </motion.button>
              ))}
            </div>
          </div>

          {/* Lembretes */}
          <div>
            <Rotulo icon={<Bell size={14} />}>Lembretes</Rotulo>
            <ul className="grid gap-2 mb-2">
              <AnimatePresence initial={false}>
                {lems.map((l) => (
                  <motion.li key={l.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden">
                    <div className={`flex items-center gap-2 rounded-xl px-3 py-2 bg-surface-2 ${l.confirmado ? 'opacity-50' : ''}`}>
                      {l.insistente ? <BellRing size={16} className="text-rose-500" /> : <Bell size={16} className="text-accent" />}
                      <span className="text-sm font-semibold flex-1">
                        {fmt(l.quando, "EEE, d MMM 'às' HH:mm")}
                        {l.confirmado && <span className="text-xs text-muted"> · entregue</span>}
                      </span>
                      <button onClick={() => setLems((ls) => ls.map((x) => x.id === l.id ? { ...x, insistente: !x.insistente, confirmado: false, enviado_em: null } : x))}
                        className={`text-xs font-bold rounded-full px-2 py-1 ${l.insistente ? 'bg-rose-500 text-white' : 'text-muted border border-line'}`}
                        title="Repete a cada 5 minutos até você confirmar">
                        {l.insistente ? 'Insistente' : 'Normal'}
                      </button>
                      <button onClick={() => setLems((ls) => ls.filter((x) => x.id !== l.id))} className="text-muted hover:text-rose-500 p-1"><X size={14} /></button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
            <div className="flex flex-wrap gap-1.5">
              {ref && PRESETS.map((p) => (
                <motion.button key={p.min} whileTap={{ scale: 0.92 }}
                  onClick={() => {
                    const base = new Date(ref)
                    if (semHora && !d.inicio) base.setHours(9, 0, 0, 0)
                    addLembrete(new Date(base.getTime() - p.min * 60_000))
                  }}
                  className="text-xs font-semibold rounded-full px-2.5 py-1 border border-dashed border-line text-muted hover:text-accent hover:border-accent transition-colors">
                  + {semHora && !d.inicio ? (p.min === 0 ? 'No dia, 9h' : `${p.label.replace(' antes', '')} antes das 9h`) : p.label}
                </motion.button>
              ))}
              <div className="flex items-center gap-1">
                <input type="datetime-local" className="campo !py-1 !text-xs !w-auto" value={lemCustom} onChange={(e) => setLemCustom(e.target.value)} />
                <button disabled={!lemCustom} onClick={() => { addLembrete(new Date(lemCustom)); setLemCustom('') }}
                  className="text-xs font-bold text-accent disabled:opacity-40 px-1"><Plus size={16} /></button>
              </div>
            </div>
            {!ref && <p className="text-xs text-muted mt-1">Defina um prazo ou horário para usar os atalhos de lembrete.</p>}
          </div>

          {/* Subtarefas */}
          <div>
            <Rotulo>Subtarefas {d.subtarefas.length > 0 && `· ${d.subtarefas.filter((s) => s.feito).length}/${d.subtarefas.length}`}</Rotulo>
            {d.subtarefas.length > 0 && (
              <div className="h-1.5 rounded-full bg-surface-2 mb-2 overflow-hidden">
                <motion.div className="h-full btn-grad" animate={{ width: `${(d.subtarefas.filter((s) => s.feito).length / d.subtarefas.length) * 100}%` }} />
              </div>
            )}
            <Reorder.Group axis="y" values={d.subtarefas} onReorder={(v) => set('subtarefas', v)} className="grid gap-1.5">
              <AnimatePresence initial={false}>
                {d.subtarefas.map((s) => (
                  <Reorder.Item key={s.id} value={s} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                    className="flex items-center gap-2 rounded-xl px-2 py-1.5 bg-surface-2 group">
                    <GripVertical size={14} className="text-muted cursor-grab" />
                    <Check feito={s.feito} cor={AREA_INFO[d.area].cor} tamanho={18}
                      onClick={() => { if (!s.feito) som('subtarefa'); set('subtarefas', d.subtarefas.map((x) => x.id === s.id ? { ...x, feito: !x.feito } : x)) }} />
                    <input value={s.titulo} onChange={(e) => set('subtarefas', d.subtarefas.map((x) => x.id === s.id ? { ...x, titulo: e.target.value } : x))}
                      className={`flex-1 bg-transparent text-sm ${s.feito ? 'line-through text-muted' : ''}`} />
                    <button onClick={() => set('subtarefas', d.subtarefas.filter((x) => x.id !== s.id))} className="text-muted hover:text-rose-500 opacity-0 group-hover:opacity-100"><X size={14} /></button>
                  </Reorder.Item>
                ))}
              </AnimatePresence>
            </Reorder.Group>
            <div className="flex items-center gap-2 mt-2">
              <Plus size={16} className="text-muted" />
              <input value={novaSub} onChange={(e) => setNovaSub(e.target.value)} placeholder="Adicionar subtarefa e Enter"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && novaSub.trim()) {
                    som('toque')
                    set('subtarefas', [...d.subtarefas, { id: uid(), titulo: novaSub.trim(), feito: false }])
                    setNovaSub('')
                  }
                }}
                className="flex-1 bg-transparent text-sm py-1" />
            </div>
          </div>

          <div>
            <Rotulo>Notas</Rotulo>
            <textarea className="campo min-h-24 resize-y" value={d.notas} onChange={(e) => set('notas', e.target.value)} placeholder="Detalhes, links, contexto…" />
          </div>
        </div>

        <div className="sticky bottom-0 bg-bg/90 backdrop-blur flex items-center gap-2 px-5 py-3 border-t border-line">
          {existe && (
            <button onClick={() => { excluir(d.id); fechar() }} className="text-rose-500 font-semibold text-sm inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-rose-500/10">
              <Trash2 size={16} /> Excluir
            </button>
          )}
          <span className="hidden md:block text-xs text-muted ml-2">Ctrl+Enter para salvar</span>
          <motion.button whileTap={{ scale: 0.95 }} onClick={guardar} className="ml-auto btn-grad text-white font-bold rounded-xl px-6 py-2.5">
            Salvar
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  )
}

function Rotulo({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return <div className="text-xs font-bold uppercase tracking-wider text-muted mb-1.5 flex items-center gap-1.5">{icon}{children}</div>
}
