import { useMemo } from 'react'
import { motion } from 'motion/react'
import { isSameDay, startOfDay, subDays } from 'date-fns'
import { Flame, Target, TrendingUp, AlertTriangle } from 'lucide-react'
import { useStore } from '../lib/store'
import { atrasada, fmt } from '../lib/datas'
import { AREA_INFO } from '../lib/types'
import { Anel, Contador } from '../components/ui'
import { Cabecalho } from './Proximos'

export default function Painel() {
  const { demandas, projetos } = useStore()

  const st = useMemo(() => {
    const feitas = demandas.filter((d) => d.status === 'feito' && d.concluida_em)
    const hoje = startOfDay(new Date())
    const dias = Array.from({ length: 7 }, (_, i) => {
      const dia = subDays(hoje, 6 - i)
      const doDia = feitas.filter((d) => isSameDay(new Date(d.concluida_em!), dia))
      return { dia, pessoal: doDia.filter((d) => d.area === 'pessoal').length, profissional: doDia.filter((d) => d.area === 'profissional').length }
    })
    let seq = 0
    for (let i = 0; i < 365; i++) {
      const dia = subDays(hoje, i)
      if (feitas.some((d) => isSameDay(new Date(d.concluida_em!), dia))) seq++
      else if (i > 0) break
    }
    const abertas = demandas.filter((d) => d.status !== 'feito')
    const semana = dias.reduce((s, d) => s + d.pessoal + d.profissional, 0)
    const comPrazoSemana = demandas.filter((d) => d.prazo && new Date(d.prazo) >= subDays(hoje, 6) && new Date(d.prazo) < new Date())
    const noPrazo = comPrazoSemana.filter((d) => d.status === 'feito' && d.concluida_em! <= d.prazo!).length
    return {
      dias, seq, semana,
      pontualidade: comPrazoSemana.length ? noPrazo / comPrazoSemana.length : 1,
      atrasadas: abertas.filter(atrasada).length,
      abertasP: abertas.filter((d) => d.area === 'pessoal').length,
      abertasW: abertas.filter((d) => d.area === 'profissional').length,
      porProjeto: projetos.map((p) => ({
        p, total: demandas.filter((d) => d.projeto_id === p.id).length,
        feitas: demandas.filter((d) => d.projeto_id === p.id && d.status === 'feito').length,
      })).filter((x) => x.total).sort((a, b) => b.total - a.total).slice(0, 6),
    }
  }, [demandas, projetos])

  const max = Math.max(1, ...st.dias.map((d) => d.pessoal + d.profissional))
  const totAb = st.abertasP + st.abertasW

  return (
    <div>
      <Cabecalho titulo="Painel" sub="Como está seu ritmo — e o equilíbrio entre vida pessoal e trabalho." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Kpi i={0} icon={<TrendingUp size={18} />} cor="#8b5cf6" valor={st.semana} txt="concluídas em 7 dias" />
        <Kpi i={1} icon={<Flame size={18} />} cor="#f97316" valor={st.seq} txt={st.seq === 1 ? 'dia seguido' : 'dias seguidos'} />
        <Kpi i={2} icon={<Target size={18} />} cor="#10b981" valor={Math.round(st.pontualidade * 100)} sufixo="%" txt="no prazo (7 dias)" />
        <Kpi i={3} icon={<AlertTriangle size={18} />} cor="#f43f5e" valor={st.atrasadas} txt="atrasadas agora" />
      </div>

      <div className="grid lg:grid-cols-[1.6fr_1fr] gap-5">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="glass rounded-3xl p-5 shadow-card">
          <div className="flex items-center mb-4">
            <h3 className="font-bold">Concluídas por dia</h3>
            <div className="ml-auto flex gap-3 text-xs font-semibold text-muted">
              <span className="flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: AREA_INFO.pessoal.cor }} />Pessoal</span>
              <span className="flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: AREA_INFO.profissional.cor }} />Profissional</span>
            </div>
          </div>
          <div className="flex items-end gap-3 h-48">
            {st.dias.map((d, i) => {
              const tot = d.pessoal + d.profissional
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-2 h-full group">
                  <div className="flex-1 w-full flex flex-col justify-end items-center">
                    <span className="text-xs font-bold text-muted mb-1 opacity-0 group-hover:opacity-100 transition-opacity">{tot}</span>
                    <motion.div className="w-full max-w-10 rounded-xl overflow-hidden flex flex-col-reverse"
                      initial={{ height: 0 }} animate={{ height: `${(tot / max) * 100}%` }}
                      transition={{ delay: 0.2 + i * 0.06, type: 'spring', stiffness: 120, damping: 18 }}
                      style={{ minHeight: tot ? 6 : 3, background: tot ? undefined : 'var(--border)' }}>
                      <div style={{ flex: d.pessoal, background: AREA_INFO.pessoal.cor }} />
                      <div style={{ flex: d.profissional, background: AREA_INFO.profissional.cor }} />
                    </motion.div>
                  </div>
                  <span className={`text-xs font-bold capitalize ${i === 6 ? 'text-accent' : 'text-muted'}`}>{i === 6 ? 'hoje' : fmt(d.dia, 'EEE')}</span>
                </div>
              )
            })}
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="glass rounded-3xl p-5 shadow-card">
          <h3 className="font-bold mb-4">Equilíbrio das demandas abertas</h3>
          <div className="flex items-center gap-5">
            <Anel pct={totAb ? st.abertasW / totAb : 0} tam={120} espessura={14}>
              <div className="text-center">
                <Contador valor={totAb} className="text-2xl font-extrabold" />
                <div className="text-[10px] font-bold uppercase text-muted">abertas</div>
              </div>
            </Anel>
            <div className="grid gap-3 flex-1">
              {(['profissional', 'pessoal'] as const).map((a) => {
                const v = a === 'pessoal' ? st.abertasP : st.abertasW
                return (
                  <div key={a}>
                    <div className="flex justify-between text-sm font-semibold"><span>{AREA_INFO[a].emoji} {AREA_INFO[a].label}</span><span>{v}</span></div>
                    <div className="h-2 rounded-full bg-surface-2 mt-1 overflow-hidden">
                      <motion.div className="h-full rounded-full" style={{ background: AREA_INFO[a].cor }} initial={{ width: 0 }} animate={{ width: `${totAb ? (v / totAb) * 100 : 0}%` }} transition={{ delay: 0.4, duration: 0.8 }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
          {st.porProjeto.length > 0 && (
            <>
              <h3 className="font-bold mt-6 mb-3">Projetos</h3>
              <div className="grid gap-2.5">
                {st.porProjeto.map(({ p, total, feitas }, i) => (
                  <div key={p.id}>
                    <div className="flex justify-between text-sm font-semibold"><span style={{ color: p.cor }}>#{p.nome}</span><span className="text-muted">{feitas}/{total}</span></div>
                    <div className="h-1.5 rounded-full bg-surface-2 mt-1 overflow-hidden">
                      <motion.div className="h-full rounded-full" style={{ background: p.cor }} initial={{ width: 0 }} animate={{ width: `${(feitas / total) * 100}%` }} transition={{ delay: 0.5 + i * 0.08, duration: 0.7 }} />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </motion.div>
      </div>
    </div>
  )
}

function Kpi({ icon, cor, valor, txt, sufixo, i }: { icon: React.ReactNode; cor: string; valor: number; txt: string; sufixo?: string; i: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} whileHover={{ y: -3 }}
      className="glass rounded-3xl p-4 shadow-card relative overflow-hidden">
      <div className="absolute -right-6 -top-6 size-24 rounded-full blur-2xl opacity-30" style={{ background: cor }} />
      <div className="size-9 rounded-xl grid place-items-center text-white mb-3" style={{ background: cor }}>{icon}</div>
      <div className="text-3xl font-extrabold"><Contador valor={valor} />{sufixo}</div>
      <div className="text-xs font-semibold text-muted">{txt}</div>
    </motion.div>
  )
}
