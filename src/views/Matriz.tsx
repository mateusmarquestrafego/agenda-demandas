import { useMemo } from 'react'
import { CalendarPlus, Flame, Trash2, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { Quadro, type Coluna } from '../components/Quadro'
import { Cabecalho } from './Proximos'
import { FiltroAreas } from '../components/ui'
import { ordenar } from '../components/TaskItem'
import type { Demanda, Prioridade } from '../lib/types'

const urgente = (d: Demanda) => d.prioridade <= 2
const importante = (d: Demanda) => d.importante

export default function Matriz() {
  const { visiveis, salvar } = useStore()
  const colunas: Coluna[] = useMemo(() => {
    const ab = visiveis.filter((d) => d.status !== 'feito').sort(ordenar)
    return [
      { id: 'q1', titulo: 'Fazer agora', descricao: 'Urgente e importante', cor: '#f43f5e', icone: <Flame size={16} className="text-rose-500" />, itens: ab.filter((d) => urgente(d) && importante(d)) },
      { id: 'q2', titulo: 'Agendar', descricao: 'Importante, sem urgência — onde mora o crescimento', cor: '#8b5cf6', icone: <CalendarPlus size={16} className="text-violet-500" />, itens: ab.filter((d) => !urgente(d) && importante(d)) },
      { id: 'q3', titulo: 'Delegar', descricao: 'Urgente, mas pouco importante', cor: '#f59e0b', icone: <Users size={16} className="text-amber-500" />, itens: ab.filter((d) => urgente(d) && !importante(d)) },
      { id: 'q4', titulo: 'Eliminar / depois', descricao: 'Nem urgente nem importante', cor: '#64748b', icone: <Trash2 size={16} className="text-slate-500" />, itens: ab.filter((d) => !urgente(d) && !importante(d)) },
    ]
  }, [visiveis])

  return (
    <div>
      <Cabecalho titulo="Matriz de prioridade" sub="Arraste entre os quadrantes para redefinir urgência e importância.">
        <FiltroAreas compacto />
      </Cabecalho>
      <Quadro
        colunas={colunas}
        classe="grid md:grid-cols-2 gap-4"
        aoSoltar={(id, q) => {
          const d = visiveis.find((x) => x.id === id)
          if (!d) return
          const urg = q === 'q1' || q === 'q3'
          const imp = q === 'q1' || q === 'q2'
          let prioridade: Prioridade = d.prioridade
          if (urg && prioridade > 2) prioridade = imp ? 1 : 2
          if (!urg && prioridade <= 2) prioridade = 3
          salvar({ ...d, importante: imp, prioridade })
        }}
      />
    </div>
  )
}
