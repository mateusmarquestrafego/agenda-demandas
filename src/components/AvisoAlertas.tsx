import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { BellRing, Share, X } from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '../lib/store'
import { ativarPush, pushAtivo, pushConfigurado, pushSuportado } from '../lib/push'
import { som } from '../lib/sons'

const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent)
const instalado = () => matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true

/**
 * Garante que ESTE aparelho receba alertas com o app fechado:
 * - se a permissão já foi dada, (re)inscreve em silêncio a cada abertura;
 * - se não, mostra um aviso com o botão para ativar.
 */
export default function AvisoAlertas() {
  const { modo } = useStore()
  const [ativo, setAtivo] = useState(pushAtivo())
  const [fechado, setFechado] = useState(() => sessionStorage.getItem('fluxo:aviso-fechado') === '1')
  const [ocupado, setOcupado] = useState(false)
  const nuvem = modo === 'nuvem' && pushConfigurado()

  useEffect(() => {
    if (!nuvem || !pushSuportado()) return
    if (Notification.permission === 'granted') {
      ativarPush().then((r) => setAtivo(r === 'ok')).catch(() => setAtivo(false))
    } else {
      setAtivo(false)
    }
  }, [nuvem])

  if (!nuvem || ativo || fechado) return null
  const precisaInstalar = iOS && !instalado()
  const negado = pushSuportado() && Notification.permission === 'denied'
  if (!pushSuportado() && !precisaInstalar) return null

  const ativar = async () => {
    setOcupado(true)
    try {
      const r = await ativarPush()
      if (r === 'ok') {
        setAtivo(true)
        som('sucesso')
        toast.success('Alertas ativados neste aparelho 🔔', { description: 'Você será avisado mesmo com o app fechado.' })
      } else if (r === 'sem-permissao') {
        som('erro')
        toast.error('Permissão bloqueada', { description: 'Libere as notificações deste site nas configurações do navegador.' })
      }
    } catch (e: any) {
      som('erro')
      toast.error('Não foi possível ativar', { description: e?.message })
    } finally {
      setOcupado(false)
    }
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -16 }}
        className="relative overflow-hidden rounded-2xl p-4 mb-6 text-white shadow-card btn-grad"
      >
        <motion.div className="absolute -right-6 -top-6 size-28 rounded-full bg-white/15"
          animate={{ scale: [1, 1.25, 1] }} transition={{ duration: 2.4, repeat: Infinity }} />
        <div className="relative flex items-center gap-3">
          <motion.div animate={{ rotate: [0, -18, 18, -12, 12, 0] }} transition={{ duration: 1, repeat: Infinity, repeatDelay: 2.5 }}
            className="size-11 shrink-0 rounded-xl bg-white/20 grid place-items-center">
            <BellRing size={22} />
          </motion.div>
          <div className="flex-1 min-w-0">
            <div className="font-extrabold">Ative os alertas neste aparelho</div>
            <div className="text-sm text-white/85">
              {precisaInstalar
                ? <>No iPhone: toque em <Share size={13} className="inline -mt-0.5" /> <b>Compartilhar → Adicionar à Tela de Início</b> e abra o Fluxo pelo ícone.</>
                : negado
                  ? 'As notificações estão bloqueadas. Toque no cadeado ao lado do endereço e permita notificações.'
                  : 'Receba avisos das demandas agendadas mesmo com o app fechado — no celular e no PC.'}
            </div>
          </div>
          {!precisaInstalar && !negado && (
            <motion.button whileTap={{ scale: 0.94 }} onClick={ativar} disabled={ocupado}
              className="shrink-0 bg-white text-violet-700 font-extrabold rounded-xl px-4 py-2 text-sm">
              {ocupado ? '…' : 'Ativar'}
            </motion.button>
          )}
          <button onClick={() => { sessionStorage.setItem('fluxo:aviso-fechado', '1'); setFechado(true) }}
            className="shrink-0 text-white/70 hover:text-white p-1" aria-label="Fechar aviso"><X size={18} /></button>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
