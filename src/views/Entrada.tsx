import { useMemo } from 'react'
import { useStore } from '../lib/store'
import QuickAdd from '../components/QuickAdd'
import { ListaDemandas } from '../components/TaskItem'
import { FiltroAreas, Secao, Vazio } from '../components/ui'
import { Cabecalho } from './Proximos'

export default function Entrada() {
  const { visiveis } = useStore()
  const itens = useMemo(
    () => visiveis.filter((d) => d.status === 'inbox' && !d.prazo && !d.inicio).sort((a, b) => b.criada_em.localeCompare(a.criada_em)),
    [visiveis],
  )
  const semData = useMemo(
    () => visiveis.filter((d) => d.status !== 'inbox' && d.status !== 'feito' && !d.prazo && !d.inicio),
    [visiveis],
  )
  return (
    <div>
      <Cabecalho titulo="Entrada" sub="Capture tudo aqui e organize depois — sem pensar em data agora." />
      <div className="mb-5"><FiltroAreas /></div>
      <div className="mb-7"><QuickAdd extra={{ status: 'inbox' }} placeholder="Jogue aqui qualquer coisa que surgir…" /></div>
      <Secao titulo="Para organizar" contagem={itens.length} cor="#06b6d4">
        {itens.length ? <ListaDemandas itens={itens} /> : <Vazio emoji="📭" titulo="Entrada vazia" texto="Mente leve! Tudo que você capturar sem data aparece aqui." />}
      </Secao>
      {semData.length > 0 && (
        <Secao titulo="Em andamento sem data" contagem={semData.length} cor="#8b5cf6">
          <ListaDemandas itens={semData} />
        </Secao>
      )}
    </div>
  )
}
