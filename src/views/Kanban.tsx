import { useMemo } from 'react'
import { subDays } from 'date-fns'
import { useStore } from '../lib/store'
import { Quadro, type Coluna } from '../components/Quadro'
import { Cabecalho } from './Proximos'
import { FiltroAreas } from '../components/ui'
import { ordenar } from '../components/TaskItem'
import type { Status } from '../lib/types'
import { comemorar } from '../components/ui'

const COLS: { id: Status; titulo: string; cor: string }[] = [
  { id: 'inbox', titulo: 'Entrada', cor: '#64748b' },
  { id: 'a_fazer', titulo: 'A fazer', cor: '#8b5cf6' },
  { id: 'fazendo', titulo: 'Fazendo', cor: '#06b6d4' },
  { id: 'aguardando', titulo: 'Aguardando', cor: '#f59e0b' },
  { id: 'feito', titulo: 'Feito', cor: '#10b981' },
]

export default function Kanban() {
  const { visiveis, mudarStatus } = useStore()
  const colunas: Coluna[] = useMemo(() => {
    const limite = subDays(new Date(), 7).toISOString()
    return COLS.map((c) => ({
      ...c,
      itens: visiveis
        .filter((d) => d.status === c.id && (c.id !== 'feito' || (d.concluida_em ?? '') >= limite))
        .sort(c.id === 'feito' ? (a, b) => (b.concluida_em ?? '').localeCompare(a.concluida_em ?? '') : ordenar),
    }))
  }, [visiveis])

  return (
    <div>
      <Cabecalho titulo="Quadro" sub="Acompanhe o andamento das demandas arrastando entre as colunas.">
        <FiltroAreas compacto />
      </Cabecalho>
      <div className="overflow-x-auto sem-scroll -mx-4 px-4 pb-4">
        <Quadro
          colunas={colunas}
          classe="grid grid-flow-col auto-cols-[minmax(260px,1fr)] gap-4 min-w-max lg:min-w-0"
          aoSoltar={(id, col) => {
            if (col === 'feito') comemorar(null, true)
            mudarStatus(id, col as Status)
          }}
        />
      </div>
    </div>
  )
}
