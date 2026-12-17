import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ArrowRight, Eye, EyeOff, HardDrive, KeyRound, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { som } from '../lib/sons'

/**
 * Uso pessoal: sem cadastro nem e-mail. Você define um código na primeira vez
 * e digita uma única vez em cada aparelho — depois o app fica conectado.
 * Por baixo, o código é a senha de um usuário fixo do Supabase.
 */
const DONO = import.meta.env.VITE_DONO_EMAIL as string || 'dono@fluxo-agenda.app'

export default function Login({ usarLocal }: { usarLocal: () => void }) {
  const [codigo, setCodigo] = useState('')
  const [ver, setVer] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')
  const [tremer, setTremer] = useState(0)

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (codigo.length < 6) return falhar('O código precisa ter pelo menos 6 caracteres.')
    setCarregando(true)
    setErro('')
    try {
      const r = await supabase!.auth.signInWithPassword({ email: DONO, password: codigo })
      if (!r.error) { som('sucesso'); return }
      if (r.error.code !== 'invalid_credentials') throw r.error
      // Primeiro acesso: cria o usuário com este código
      const c = await supabase!.auth.signUp({ email: DONO, password: codigo })
      if (c.error) {
        // cadastros bloqueados ou usuário já existe => o código está errado
        if (['signup_disabled', 'user_already_exists', 'email_exists'].includes(c.error.code ?? '') || /already|disabled|not allowed/i.test(c.error.message))
          return falhar('Código incorreto.')
        throw c.error
      }
      if (c.data.session) som('sucesso')
      else falhar('Não foi possível criar o acesso. Tente de novo.')
    } catch (err: any) {
      falhar(err?.message ?? String(err))
    } finally {
      setCarregando(false)
    }
  }

  function falhar(msg: string) {
    som('erro')
    setErro(msg)
    setTremer((x) => x + 1)
    setCarregando(false)
  }

  return (
    <div className="relative z-10 min-h-full grid place-items-center p-5">
      <motion.div initial={{ opacity: 0, y: 30, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 24 }}
        className="glass w-full max-w-md rounded-[2rem] p-7 md:p-9 shadow-card">
        <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.15 }}
          className="size-16 rounded-2xl btn-grad grid place-items-center mb-5">
          <svg viewBox="0 0 24 24" className="size-9"><motion.path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5, duration: 0.6 }} /></svg>
        </motion.div>
        <h1 className="text-3xl font-extrabold tracking-tight"><span className="texto-gradiente">Fluxo</span></h1>
        <p className="text-muted mt-1 mb-6">
          Digite seu <b className="text-ink">código pessoal</b>. Na primeira vez, o código que você digitar vira o seu código.
          Depois, cada aparelho pede só uma vez.
        </p>

        <form onSubmit={entrar}>
          <motion.div key={tremer} animate={tremer ? { x: [0, -10, 10, -7, 7, -3, 0] } : undefined} transition={{ duration: 0.4 }}
            className="relative">
            <KeyRound size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              autoFocus
              type={ver ? 'text' : 'password'}
              autoComplete="current-password"
              className="campo !pl-10 !pr-11 !py-3 text-lg tracking-wider"
              placeholder="Seu código"
              value={codigo}
              onChange={(e) => { setCodigo(e.target.value); setErro('') }}
            />
            <button type="button" onClick={() => setVer(!ver)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink" aria-label="Mostrar código">
              {ver ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </motion.div>
          <AnimatePresence>
            {erro && (
              <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                className="text-sm text-rose-500 font-semibold mt-2">{erro}</motion.p>
            )}
          </AnimatePresence>
          <motion.button whileTap={{ scale: 0.97 }} disabled={carregando}
            className="w-full btn-grad text-white font-bold rounded-xl py-3 mt-4 inline-flex justify-center items-center gap-2">
            {carregando ? <Loader2 className="animate-spin" size={18} /> : <>Entrar <ArrowRight size={18} /></>}
          </motion.button>
        </form>

        <p className="text-xs text-muted mt-4">
          Guarde bem o código: é ele que protege suas demandas e libera os alertas no celular e no PC.
        </p>
        <div className="flex items-center gap-3 my-5 text-xs text-muted"><span className="h-px flex-1 bg-line" />ou<span className="h-px flex-1 bg-line" /></div>
        <button onClick={usarLocal} className="w-full text-sm font-semibold text-muted hover:text-ink inline-flex justify-center items-center gap-2">
          <HardDrive size={16} /> Usar sem nuvem (sem alertas com o app fechado)
        </button>
      </motion.div>
    </div>
  )
}
