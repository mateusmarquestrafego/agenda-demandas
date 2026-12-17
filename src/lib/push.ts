import { supabase } from './supabase'

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export const pushSuportado = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export const pushConfigurado = () => Boolean(VAPID && supabase)

function b64ParaUint8(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)))
}

export async function pedirPermissao(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied'
  if (Notification.permission !== 'default') return Notification.permission
  return Notification.requestPermission()
}

/** Inscreve este aparelho para receber notificações mesmo com o app fechado. */
export async function ativarPush(): Promise<'ok' | 'sem-permissao' | 'nao-suportado' | 'sem-config'> {
  if (!pushSuportado()) return 'nao-suportado'
  if ((await pedirPermissao()) !== 'granted') return 'sem-permissao'
  if (!pushConfigurado()) return 'sem-config'
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub)
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ParaUint8(VAPID!) })
  const j = sub.toJSON()
  const { error } = await supabase!.from('push_subscriptions').upsert(
    { endpoint: j.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth, user_agent: navigator.userAgent.slice(0, 200) },
    { onConflict: 'endpoint' },
  )
  if (error) throw error
  localStorage.setItem('fluxo:push', '1')
  return 'ok'
}

export async function desativarPush() {
  localStorage.removeItem('fluxo:push')
  if (!pushSuportado()) return
  const reg = await navigator.serviceWorker.ready
  const sub = await reg.pushManager.getSubscription()
  if (sub) {
    await supabase?.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  }
}

export const pushAtivo = () => localStorage.getItem('fluxo:push') === '1'

/** Mostra notificação do sistema a partir do próprio app (usado no modo local). */
export async function notificarLocal(carga: Record<string, unknown>) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  const reg = await navigator.serviceWorker?.getRegistration()
  if (reg?.active) reg.active.postMessage({ tipo: 'notificar', carga: { ...carga, local: true } })
  else new Notification(String(carga.titulo), { body: String(carga.corpo) })
}
