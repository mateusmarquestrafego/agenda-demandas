import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { toast } from 'sonner'
import { Bell, BellOff, Cloud, HardDrive, LogOut, Moon, Plus, Sun, Trash2, Download, Smartphone } from 'lucide-react'
import { useStore } from '../lib/store'
import { ativarPush, desativarPush, pedirPermissao, pushAtivo, pushConfigurado, pushSuportado, notificarLocal } from '../lib/push'
import { supabaseConfigurado } from '../lib/supabase'
import { AREA_INFO, uid, type Area } from '../lib/types'
import { Cabecalho } from './Proximos'
import { useTema } from '../lib/tema'
import { LISTA_SONS, configSom, definirSom, som } from '../lib/sons'
import { Volume2, VolumeX } from 'lucide-react'

// capturado cedo em main.tsx
let eventoInstalar: any = (window as any).__eventoInstalar ?? null

export default function Ajustes() {
  const { prefs, salvarPrefs, projetos, salvarProjeto, excluirProjeto, modo, session, sair, demandas, lembretes } = useStore()
  const [tema, setTema] = useTema()
  const [push, setPush] = useState(pushAtivo())
  const [perm, setPerm] = useState<NotificationPermission | 'indisponivel'>(() => ('Notification' in window ? Notification.permission : 'indisponivel'))
  const [somCfg, setSomCfg] = useState(configSom())
  const mudarSom = (c: Partial<typeof somCfg>) => { definirSom(c); setSomCfg(configSom()) }
  const [novoProj, setNovoProj] = useState('')
  const [areaProj, setAreaProj] = useState<Area>('profissional')
  const [podeInstalar, setPodeInstalar] = useState(!!eventoInstalar)
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent)
  const standalone = matchMedia('(display-mode: standalone)').matches

  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); eventoInstalar = e; setPodeInstalar(true) }
    addEventListener('beforeinstallprompt', h)
    return () => removeEventListener('beforeinstallprompt', h)
  }, [])

  const ligarNotificacoes = async () => {
    if (modo === 'local' || !pushConfigurado()) {
      const p = await pedirPermissao()
      setPerm(p)
      if (p === 'granted') toast.success('Notificações ativadas neste aparelho', { description: 'Funcionam enquanto o app estiver aberto ou em segundo plano.' })
      else toast.error('Permissão negada no navegador')
      return
    }
    try {
      const r = await ativarPush()
      setPerm(Notification.permission)
      if (r === 'ok') { setPush(true); som('sucesso'); toast.success('Push ativado! 🎉', { description: 'Você receberá alertas mesmo com o app fechado.' }) }
      else if (r === 'sem-permissao') toast.error('Permissão negada no navegador')
      else if (r === 'nao-suportado') toast.error(iOS ? 'No iPhone, instale o app na Tela de Início primeiro' : 'Este navegador não suporta push')
    } catch (e: any) {
      toast.error('Erro ao ativar push', { description: e?.message })
    }
  }

  const exportar = () => {
    const blob = new Blob([JSON.stringify({ demandas, lembretes, projetos, prefs }, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `fluxo-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
  }

  return (
    <div className="max-w-3xl">
      <Cabecalho titulo="Ajustes" />

      <Cartao titulo="Conta e sincronização" i={0}>
        <div className="flex items-center gap-3">
          <div className={`size-11 rounded-2xl grid place-items-center text-white ${modo === 'nuvem' ? 'bg-emerald-500' : 'bg-slate-500'}`}>
            {modo === 'nuvem' ? <Cloud size={20} /> : <HardDrive size={20} />}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-bold">{modo === 'nuvem' ? 'Sincronizado na nuvem' : 'Somente neste aparelho'}</div>
            <div className="text-sm text-muted truncate">
              {modo === 'nuvem' ? 'Conectado com seu código pessoal — PC e celular sincronizados.' : supabaseConfigurado ? 'Conecte com seu código para sincronizar e receber alertas com o app fechado.' : 'Configure o Supabase para sincronizar (veja o README).'}
            </div>
          </div>
          {(modo === 'nuvem' || supabaseConfigurado) && (
            <button onClick={sair} className="text-sm font-semibold inline-flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-surface-2">
              <LogOut size={16} /> {modo === 'nuvem' ? 'Desconectar' : 'Conectar'}
            </button>
          )}
        </div>
      </Cartao>

      <Cartao titulo="Notificações e alertas" i={1}>
        <div className="flex items-center gap-3 mb-4">
          <motion.div animate={push || perm === 'granted' ? { rotate: [0, -15, 15, -10, 10, 0] } : {}} transition={{ duration: 0.8 }}
            className={`size-11 rounded-2xl grid place-items-center text-white ${push || perm === 'granted' ? 'btn-grad' : 'bg-slate-500'}`}>
            {push || perm === 'granted' ? <Bell size={20} /> : <BellOff size={20} />}
          </motion.div>
          <div className="flex-1">
            <div className="font-bold">
              {push ? 'Push ativo — alertas mesmo com o app fechado' : perm === 'granted' ? 'Alertas ativos com o app aberto' : 'Notificações desligadas'}
            </div>
            <div className="text-sm text-muted">
              {!pushSuportado() ? 'Este navegador não suporta notificações push.' :
                modo === 'nuvem' && !pushConfigurado() ? 'Falta a chave VAPID no .env para push em segundo plano.' :
                  'Lembretes, alertas insistentes e resumos do dia.'}
            </div>
          </div>
          {push
            ? <button onClick={async () => { await desativarPush(); setPush(false); toast('Push desativado neste aparelho') }} className="text-sm font-semibold px-3 py-2 rounded-xl hover:bg-surface-2">Desativar</button>
            : <motion.button whileTap={{ scale: 0.95 }} onClick={ligarNotificacoes} className="btn-grad text-white text-sm font-bold px-4 py-2 rounded-xl">Ativar</motion.button>}
        </div>
        {perm === 'granted' && (
          <button onClick={() => notificarLocal({ titulo: '🔔 Teste do Fluxo', corpo: 'Se você está vendo isto, as notificações funcionam!' })}
            className="text-sm font-semibold text-accent mb-4 hover:underline">Enviar notificação de teste</button>
        )}
        {iOS && !standalone && (
          <div className="text-sm rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 p-3 mb-4">
            📱 No iPhone: toque em <b>Compartilhar → Adicionar à Tela de Início</b> e abra o app por lá para receber notificações.
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-4">
          <Campo rotulo="☀️ Resumo da manhã">
            <input type="time" className="campo" value={prefs.resumo_manha} onChange={(e) => salvarPrefs({ ...prefs, resumo_manha: e.target.value })} />
          </Campo>
          <Campo rotulo="🌙 Resumo da noite">
            <input type="time" className="campo" value={prefs.resumo_noite} onChange={(e) => salvarPrefs({ ...prefs, resumo_noite: e.target.value })} />
          </Campo>
          <Campo rotulo="🤫 Silêncio a partir de">
            <input type="time" className="campo" value={prefs.silencio_inicio} onChange={(e) => salvarPrefs({ ...prefs, silencio_inicio: e.target.value })} />
          </Campo>
          <Campo rotulo="…até">
            <input type="time" className="campo" value={prefs.silencio_fim} onChange={(e) => salvarPrefs({ ...prefs, silencio_fim: e.target.value })} />
          </Campo>
        </div>
        <label className="flex items-center gap-3 mt-4 cursor-pointer">
          <Interruptor on={prefs.silencio_fds_profissional} onChange={(v) => salvarPrefs({ ...prefs, silencio_fds_profissional: v })} />
          <span className="text-sm font-semibold">Não alertar demandas profissionais no fim de semana <span className="text-muted font-normal">(exceto urgentes)</span></span>
        </label>
        <p className="text-xs text-muted mt-3">Fuso horário: {prefs.timezone}. Urgentes ignoram o horário de silêncio.</p>
      </Cartao>

      <Cartao titulo="Sons" i={2}>
        <div className="flex items-center gap-3 mb-4">
          <Interruptor on={somCfg.ligado} onChange={(v) => { mudarSom({ ligado: v }); if (v) som('sucesso') }} />
          <span className="font-semibold text-sm flex-1">Sons nas interações e alertas</span>
          {somCfg.ligado ? <Volume2 size={18} className="text-accent" /> : <VolumeX size={18} className="text-muted" />}
        </div>
        <div className={somCfg.ligado ? 'transition-opacity' : 'transition-opacity opacity-40 pointer-events-none'}>
          <label className="flex items-center gap-3 mb-4">
            <span className="text-sm font-semibold w-16">Volume</span>
            <input type="range" min={0.05} max={1} step={0.05} value={somCfg.volume} className="flex-1 accent-violet-500"
              onChange={(e) => mudarSom({ volume: Number(e.target.value) })} onPointerUp={() => som('concluir')} />
            <span className="text-xs text-muted w-10 text-right">{Math.round(somCfg.volume * 100)}%</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {LISTA_SONS.map(({ s, nome }) => (
              <motion.button key={s} whileTap={{ scale: 0.92 }} onClick={() => som(s)}
                className="text-xs font-bold rounded-full px-3 py-1.5 bg-surface-2 text-muted hover:text-accent inline-flex items-center gap-1">
                ▶ {nome}
              </motion.button>
            ))}
          </div>
        </div>
      </Cartao>

      <Cartao titulo="Aparência e app" i={3}>
        <div className="flex flex-wrap gap-2">
          {(['claro', 'escuro', 'sistema'] as const).map((t) => (
            <button key={t} onClick={() => setTema(t)} className="relative px-4 py-2 rounded-xl text-sm font-bold border border-line">
              {tema === t && <motion.span layoutId="tema" className="absolute inset-0 rounded-xl btn-grad" />}
              <span className={`relative inline-flex items-center gap-1.5 ${tema === t ? 'text-white' : 'text-muted'}`}>
                {t === 'claro' ? <Sun size={15} /> : t === 'escuro' ? <Moon size={15} /> : <Smartphone size={15} />}
                {t[0].toUpperCase() + t.slice(1)}
              </span>
            </button>
          ))}
          {podeInstalar && !standalone && (
            <button onClick={async () => { eventoInstalar?.prompt(); await eventoInstalar?.userChoice; setPodeInstalar(false) }}
              className="px-4 py-2 rounded-xl text-sm font-bold border border-accent text-accent inline-flex items-center gap-1.5">
              <Download size={15} /> Instalar app
            </button>
          )}
          <button onClick={exportar} className="px-4 py-2 rounded-xl text-sm font-bold border border-line text-muted inline-flex items-center gap-1.5">
            <Download size={15} /> Exportar backup
          </button>
        </div>
      </Cartao>

      <Cartao titulo="Projetos" i={4}>
        <div className="grid gap-2 mb-3">
          {projetos.map((p) => (
            <motion.div layout key={p.id} className="flex items-center gap-3 rounded-xl px-3 py-2 bg-surface-2">
              <input type="color" value={p.cor} onChange={(e) => salvarProjeto({ ...p, cor: e.target.value })} className="size-6 rounded-full overflow-hidden cursor-pointer bg-transparent" />
              <input value={p.nome} onChange={(e) => salvarProjeto({ ...p, nome: e.target.value })} className="flex-1 bg-transparent font-semibold" />
              <select value={p.area} onChange={(e) => salvarProjeto({ ...p, area: e.target.value as Area })} className="bg-transparent text-sm text-muted">
                <option value="pessoal">🏠 Pessoal</option>
                <option value="profissional">💼 Profissional</option>
              </select>
              <button onClick={() => excluirProjeto(p.id)} className="text-muted hover:text-rose-500"><Trash2 size={16} /></button>
            </motion.div>
          ))}
          {!projetos.length && <p className="text-sm text-muted">Crie projetos aqui ou digitando <b>#nome</b> ao adicionar uma demanda.</p>}
        </div>
        <div className="flex gap-2">
          <input className="campo" placeholder="Novo projeto" value={novoProj} onChange={(e) => setNovoProj(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && criar()} />
          <select className="campo !w-auto" value={areaProj} onChange={(e) => setAreaProj(e.target.value as Area)}>
            <option value="profissional">{AREA_INFO.profissional.emoji}</option>
            <option value="pessoal">{AREA_INFO.pessoal.emoji}</option>
          </select>
          <button onClick={criar} className="btn-grad text-white rounded-xl px-3"><Plus size={18} /></button>
        </div>
      </Cartao>
    </div>
  )

  function criar() {
    if (!novoProj.trim()) return
    const cores = ['#8b5cf6', '#06b6d4', '#f43f5e', '#f59e0b', '#10b981', '#3b82f6', '#ec4899']
    salvarProjeto({ id: uid(), nome: novoProj.trim(), area: areaProj, cor: cores[projetos.length % cores.length] })
    setNovoProj('')
  }
}

function Cartao({ titulo, children, i }: { titulo: string; children: React.ReactNode; i: number }) {
  return (
    <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
      className="glass rounded-3xl p-5 shadow-card mb-4">
      <h2 className="text-xs font-bold uppercase tracking-wider text-muted mb-4">{titulo}</h2>
      {children}
    </motion.section>
  )
}
function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return <label className="block"><span className="text-sm font-semibold mb-1 block">{rotulo}</span>{children}</label>
}
export function Interruptor({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className={`relative w-11 h-6 rounded-full shrink-0 transition-colors ${on ? 'bg-accent' : 'bg-surface-2 border border-line'}`}>
      <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 32 }}
        className="absolute top-0.5 size-5 rounded-full bg-white shadow" style={{ left: on ? 22 : 2 }} />
    </button>
  )
}
