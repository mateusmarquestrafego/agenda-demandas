import { useMemo } from 'react'
import { motion } from 'motion/react'
import { addDays, isSameDay, startOfDay } from 'date-fns'
import { useStore } from '../lib/store'
import { fimDoDia, fmt } from '../lib/datas'
import { ListaDemandas, ordenar } from '../components/TaskItem'
import QuickAdd from '../components/QuickAdd'
import { FiltroAreas, Secao, Vazio } from '../components/ui'

export function Cabecalho({ titulo, sub, children }: { titulo: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end gap-4 mb-6">
      <div className="flex-1 min-w-0">
        <motion.h1 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-3xl md:text-4xl font-extrabold tracking-tight">{titulo}</motion.h1>
        {sub && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="text-muted mt-1">{sub}</motion.p>}
      </div>
      {children}
    </div>
  )
}

export default function Proximos() {
  const { visiveis } = useStore()
  const dias = useMemo(() => {
    const hoje = startOfDay(new Date())
    const abertas = visiveis.filter((d) => d.status !== 'feito' && (d.inicio || d.prazo))
    return Array.from({ length: 14 }, (_, i) => {
      const dia = addDays(hoje, i + 1)
      return { dia, itens: abertas.filter((d) => isSameDay(new Date(d.inicio ?? d.prazo!), dia)).sort(ordenar) }
    })
  }, [visiveis])
  const depois = useMemo(() => {
    const limite = addDays(startOfDay(new Date()), 15)
    return visiveis.filter((d) => d.status !== 'feito' && (d.inicio || d.prazo) && new Date(d.inicio ?? d.prazo!) >= limite).sort(ordenar)
  }, [visiveis])

  const total = dias.reduce((s, d) => s + d.itens.length, 0)

  return (
    <div>
      <Cabecalho titulo="Próximos" sub="Os próximos 14 dias, dia a dia." />
      <div className="mb-5"><FiltroAreas /></div>
      {/* mini-mapa de carga dos dias */}
      <div className="glass rounded-2xl p-3 mb-6 flex gap-1.5 overflow-x-auto sem-scroll">
        {dias.map(({ dia, itens }, i) => (
          <motion.a key={i} href={`#dia-${i}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.025 }}
            className="flex flex-col items-center min-w-11 rounded-xl py-1.5 hover:bg-surface-2">
            <span className="text-[10px] font-bold uppercase text-muted">{fmt(dia, 'EEEEEE')}</span>
            <span className="font-extrabold">{fmt(dia, 'd')}</span>
            <div className="flex gap-0.5 mt-1 h-1.5">
              {itens.slice(0, 4).map((d) => <span key={d.id} className="w-1.5 rounded-full" style={{ background: d.area === 'pessoal' ? '#d946ef' : '#06b6d4' }} />)}
            </div>
          </motion.a>
        ))}
      </div>
      {total === 0 && depois.length === 0 && <Vazio emoji="🗓️" titulo="Nenhuma demanda futura" texto='Crie com data, ex: "Reunião quinta 10h #trabalho".' />}
      {dias.map(({ dia, itens }, i) => (
        <div id={`dia-${i}`} key={i} className="scroll-mt-20">
          {itens.length > 0 ? (
            <Secao titulo={i === 0 ? `Amanhã · ${fmt(dia, 'd MMM')}` : fmt(dia, "EEEE · d 'de' MMM")} contagem={itens.length}>
              <ListaDemandas itens={itens} />
            </Secao>
          ) : i < 7 && total > 0 ? (
            <div className="mb-4 px-1 flex items-center gap-3 text-sm text-muted">
              <span className="font-bold uppercase text-xs tracking-wider capitalize">{fmt(dia, 'EEEE d')}</span>
              <span className="h-px flex-1 bg-line" />
              <span className="text-xs">livre</span>
            </div>
          ) : null}
        </div>
      ))}
      {depois.length > 0 && (
        <Secao titulo="Mais adiante" contagem={depois.length}><ListaDemandas itens={depois} /></Secao>
      )}
      <div className="mt-6"><QuickAdd extra={{ status: 'a_fazer', prazo: fimDoDia(addDays(new Date(), 1)).toISOString() }} placeholder="Adicionar para amanhã (ou escreva a data)…" /></div>
    </div>
  )
}
