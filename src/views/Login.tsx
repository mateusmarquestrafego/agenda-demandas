import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { toast } from 'sonner'
import { ArrowRight, HardDrive, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'

export default function Login({ usarLocal }: { usarLocal: () => void }) {
  const [modo, setModo] = useState<'entrar' | 'criar'>('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nome, setNome] = useState('')
  const [carregando, setCarregando] = useState(false)

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setCarregando(true)
    try {
      if (modo === 'entrar') {
        const { error } = await supabase!.auth.signInWithPassword({ email, password: senha })
        if (error) throw error
      } else {
        const { data, error } = await supabase!.auth.signUp({
          email, password: senha,
          options: { data: { nome }, emailRedirectTo: location.origin + location.pathname },
        })
        if (error) throw error
        if (!data.session) toast.success('Conta criada! Confirme pelo link enviado ao seu e-mail.', { duration: 10000 })
      }
    } catch (err: any) {
      const msg = String(err?.message ?? err)
      toast.error(msg.includes('Invalid login') ? 'E-mail ou senha incorretos' : msg)
    } finally {
      setCarregando(false)
    }
  }

  const google = async () => {
    const { error } = await supabase!.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })
    if (error) toast.error('Login com Google não está ativado no Supabase', { description: error.message })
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
        <h1 className="text-3xl font-extrabold tracking-tight">Bem-vindo ao <span className="texto-gradiente">Fluxo</span></h1>
        <p className="text-muted mt-1 mb-6">Demandas pessoais e profissionais, agenda e alertas num só lugar.</p>

        <div className="relative grid grid-cols-2 bg-surface-2 rounded-xl p-1 mb-5 text-sm font-bold">
          {(['entrar', 'criar'] as const).map((m) => (
            <button key={m} onClick={() => setModo(m)} className="relative py-2 rounded-lg">
              {modo === m && <motion.span layoutId="login-tab" className="absolute inset-0 bg-bg rounded-lg shadow-card" />}
              <span className={`relative ${modo === m ? '' : 'text-muted'}`}>{m === 'entrar' ? 'Entrar' : 'Criar conta'}</span>
            </button>
          ))}
        </div>

        <form onSubmit={enviar} className="grid gap-3">
          <AnimatePresence initial={false}>
            {modo === 'criar' && (
              <motion.input key="nome" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                className="campo" placeholder="Como quer ser chamado?" value={nome} onChange={(e) => setNome(e.target.value)} />
            )}
          </AnimatePresence>
          <input className="campo" type="email" required autoComplete="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className="campo" type="password" required minLength={6} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
            placeholder="Senha (mín. 6 caracteres)" value={senha} onChange={(e) => setSenha(e.target.value)} />
          <motion.button whileTap={{ scale: 0.97 }} disabled={carregando} className="btn-grad text-white font-bold rounded-xl py-3 mt-1 inline-flex justify-center items-center gap-2">
            {carregando ? <Loader2 className="animate-spin" size={18} /> : <>{modo === 'entrar' ? 'Entrar' : 'Criar conta'} <ArrowRight size={18} /></>}
          </motion.button>
        </form>

        <button onClick={google} className="w-full mt-3 rounded-xl py-3 font-bold border border-line hover:bg-surface-2 inline-flex justify-center items-center gap-2">
          <svg viewBox="0 0 24 24" className="size-5"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.8 2.4 2.6 6.6 2.6 11.9S6.8 21.4 12 21.4c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"/></svg>
          Continuar com Google
        </button>

        <div className="flex items-center gap-3 my-5 text-xs text-muted"><span className="h-px flex-1 bg-line" />ou<span className="h-px flex-1 bg-line" /></div>
        <button onClick={usarLocal} className="w-full text-sm font-semibold text-muted hover:text-ink inline-flex justify-center items-center gap-2">
          <HardDrive size={16} /> Usar sem conta (só neste aparelho)
        </button>
      </motion.div>
    </div>
  )
}
