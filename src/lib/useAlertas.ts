import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { useStore } from './store'
import { notificarLocal, pushAtivo } from './push'
import { rotuloData } from './datas'
import { AREA_INFO } from './types'
import { som } from './sons'

/**
 * Verifica lembretes vencidos enquanto o app está aberto:
 * mostra um aviso animado na tela e, no modo local (ou sem push), a notificação do sistema.
 * No modo nuvem com push ativo, o servidor é quem envia a notificação do sistema.
 */
export function useAlertas() {
  const s = useStore()
  const sref = useRef(s)
  sref.current = s
  const exibidos = useRef(new Set<string>())

  useEffect(() => {
    const verificar = () => {
      const { lembretes, demandas, modo, alternarConcluida, adiarLembrete, dispensarLembrete } = sref.current
      const agora = Date.now()
      for (const l of lembretes) {
        if (l.confirmado) continue
        const quando = new Date(l.quando).getTime()
        if (quando > agora) continue
        const d = demandas.find((x) => x.id === l.demanda_id)
        if (!d || d.status === 'feito') continue
        // atrasos de mais de 12h não disparam alerta de tela (evita enxurrada ao abrir)
        if (!l.insistente && agora - quando > 12 * 3600_000) continue
        const rodada = l.insistente ? Math.floor((agora - quando) / (l.intervalo_min * 60_000)) : 0
        const chave = `${l.id}:${l.quando}:${rodada}`
        if (exibidos.current.has(chave)) continue
        exibidos.current.add(chave)

        som(l.insistente ? 'insistente' : 'alerta')
        const corpo = `${AREA_INFO[d.area].emoji} ${rotuloData(d.inicio ?? d.prazo) || 'Sem data'}`
        toast(l.insistente ? `🔔 ${d.titulo}` : d.titulo, {
          id: l.id,
          description: corpo,
          duration: l.insistente ? Infinity : 15000,
          className: l.insistente ? 'toast-insistente' : undefined,
          action: { label: 'Concluir', onClick: () => alternarConcluida(d.id) },
          cancel: { label: 'Adiar 10 min', onClick: () => adiarLembrete(l.id, 10) },
          onDismiss: () => !l.insistente && dispensarLembrete(l.id),
        })
        if (modo === 'local' || !pushAtivo()) {
          notificarLocal({ titulo: d.titulo, corpo, lembreteId: l.id, demandaId: d.id, insistente: l.insistente })
        }
        if (!l.insistente && modo === 'local') {
          // no modo local o próprio app marca como entregue
          setTimeout(() => sref.current.dispensarLembrete(l.id), 1000)
        }
      }
    }
    verificar()
    const t = setInterval(verificar, 15_000)
    return () => clearInterval(t)
  }, [])

  // Ações vindas das notificações (service worker)
  useEffect(() => {
    const tratar = async (acao: string, lembreteId?: string, demandaId?: string) => {
      const st = sref.current
      if (acao === 'concluir' && demandaId) {
        const d = st.demandas.find((x) => x.id === demandaId)
        if (d && d.status !== 'feito') await st.alternarConcluida(demandaId)
        toast.success('Concluída pela notificação')
      } else if (acao === 'adiar' && lembreteId) {
        await st.adiarLembrete(lembreteId, 10)
        toast('Lembrete adiado por 10 minutos')
      }
    }
    const onMsg = (e: MessageEvent) => {
      const m = e.data ?? {}
      if (m.tipo === 'acao') tratar(m.acao, m.lembreteId, m.demandaId)
      if (m.tipo === 'abrir') {
        const d = sref.current.demandas.find((x) => x.id === m.demandaId)
        if (d) sref.current.abrirEditor(d)
      }
      if (m.tipo === 'recarregar') location.reload()
    }
    navigator.serviceWorker?.addEventListener('message', onMsg)

    // Aberto a partir de uma notificação (app estava fechado)
    if (!s.carregando && location.hash.includes('acao=')) {
      const p = new URLSearchParams(location.hash.slice(1))
      tratar(p.get('acao')!, p.get('l') ?? undefined, p.get('d') ?? undefined)
      history.replaceState(null, '', location.pathname)
    } else if (!s.carregando && location.hash.startsWith('#d=')) {
      const d = s.demandas.find((x) => x.id === location.hash.slice(3))
      if (d) s.abrirEditor(d)
      history.replaceState(null, '', location.pathname)
    }
    return () => navigator.serviceWorker?.removeEventListener('message', onMsg)
  }, [s.carregando])
}
