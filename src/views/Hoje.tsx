import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { isSameDay } from 'date-fns'
import { AlertTriangle, ChevronDown, Inbox, Sun, CalendarCheck } from 'lucide-react'
import { useStore } from '../lib/store'
import { atrasada, ehHoje, fmt, saudacao } from '../lib/datas'
import QuickAdd from '../components/QuickAdd'
import { ListaDemandas, ordenar } from '../components/TaskItem'
import { Anel, Contador, FiltroAreas, Secao, Vazio } from '../components/ui'
import { fimDoDia } from '../lib/datas'

export default function Hoje() {
  const { visiveis, session, salvar } = useStore()
  const [verFeitas, setVerFeitas] = useState(false)

  const { late, hoje, feitasHoje, entrada } = useMemo(() => {
    const abertas = visiveis.filter((d) => d.status !== 'feito')
    return {
      late: abertas.filter((d) => atrasada(d) && !ehHoje(d)).sort(ordenar),
      hoje: abertas.filter((d) => ehHoje(d)).sort(ordenar),
      feitasHoje: visiveis.filter((d) => d.status === 'feito' && d.concluida_em && isSameDay(new Date(d.concluida_em), new Date())),
      entrada: abertas.filter((d) => d.status === 'inbox').length,
    }
  }, [visiveis])

  const total = hoje.length + feitasHoje.length
  const pct = total ? feitasHoje.length / total : 0
  const nome = (session?.user.user_metadata?.nome as string | undefined) ?? localStorage.getItem('fluxo:nome') ?? ''

  const trazerAtrasadas = () =>
    late.forEach((d) => salvar({ ...d, prazo: fimDoDia(new Date()).toISOString(), inicio: null }))

  return (
    <div>
      <div className="flex flex-col md:flex-row md:items-center gap-5 mb-6">
        <div className="flex-1">
          <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="text-muted font-semibold capitalize">
            {fmt(new Date(), "EEEE, d 'de' MMMM")}
          </motion.div>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mt-1">
            {saudacao()}{nome ? ', ' : ''}<span className="texto-gradiente">{nome}</span>{' '}
            <motion.span className="inline-block origin-[70%_70%]" animate={{ rotate: [0, 18, -8, 18, 0] }} transition={{ duration: 1.6, delay: 0.4 }}>👋</motion.span>
          </h1>
          <div className="flex flex-wrap gap-2 mt-4">
            <Pilula icon={<Sun size={14} />} cor="#8b5cf6" n={hoje.length} txt="para hoje" />
            <Pilula icon={<AlertTriangle size={14} />} cor="#f43f5e" n={late.length} txt="atrasadas" />
            <Pilula icon={<Inbox size={14} />} cor="#06b6d4" n={entrada} txt="na entrada" />
          </div>
        </div>
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', delay: 0.1 }}
          className="glass rounded-3xl p-4 flex items-center gap-4 shadow-card self-start">
          <Anel pct={pct} tam={92} espessura={9}>
            <div className="text-center leading-none">
              <Contador valor={Math.round(pct * 100)} className="text-2xl font-extrabold" /><span className="text-sm font-bold">%</span>
            </div>
          </Anel>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-muted">Progresso do dia</div>
            <div className="text-lg font-extrabold"><Contador valor={feitasHoje.length} /> de {total} feitas</div>
            <div className="text-xs text-muted">{pct === 1 && total > 0 ? 'Dia zerado! 🎉' : 'Continue assim!'}</div>
          </div>
        </motion.div>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-5">
        <FiltroAreas />
      </div>
      <div className="mb-7"><QuickAdd extra={{ status: 'a_fazer', prazo: fimDoDia(new Date()).toISOString() }} placeholder='Algo para hoje… ex: "Ligar pro banco 14h !!"' /></div>

      <AnimatePresence>
        {late.length > 0 && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <Secao titulo="Atrasadas" contagem={late.length} cor="#f43f5e"
              acao={<button onClick={trazerAtrasadas} className="text-xs font-bold text-accent hover:underline">Mover tudo para hoje</button>}>
              <ListaDemandas itens={late} />
            </Secao>
          </motion.div>
        )}
      </AnimatePresence>

      <Secao titulo="Hoje" contagem={hoje.length} cor="#8b5cf6">
        {hoje.length ? <ListaDemandas itens={hoje} /> : (
          <Vazio emoji={feitasHoje.length ? '🏆' : '🌤️'} titulo={feitasHoje.length ? 'Tudo feito por hoje!' : 'Nada marcado para hoje'}
            texto={feitasHoje.length ? 'Aproveite o tempo livre ou adiante algo dos próximos dias.' : 'Adicione acima ou puxe algo da Entrada.'} />
        )}
      </Secao>

      {feitasHoje.length > 0 && (
        <section>
          <button onClick={() => setVerFeitas(!verFeitas)} className="flex items-center gap-2 text-sm font-bold text-muted mb-2 px-1">
            <CalendarCheck size={15} /> Concluídas hoje ({feitasHoje.length})
            <motion.span animate={{ rotate: verFeitas ? 180 : 0 }}><ChevronDown size={15} /></motion.span>
          </button>
          <AnimatePresence>
            {verFeitas && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <ListaDemandas itens={feitasHoje} compacto />
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      )}
    </div>
  )
}

function Pilula({ icon, cor, n, txt }: { icon: React.ReactNode; cor: string; n: number; txt: string }) {
  return (
    <motion.span whileHover={{ y: -2 }} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-bold"
      style={{ color: cor, background: `color-mix(in srgb, ${cor} 12%, transparent)` }}>
      {icon} <Contador valor={n} /> <span className="font-semibold opacity-80">{txt}</span>
    </motion.span>
  )
}
