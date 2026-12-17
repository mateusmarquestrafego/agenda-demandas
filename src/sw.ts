/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching'
import { clientsClaim } from 'workbox-core'

declare const self: ServiceWorkerGlobalScope

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

interface Carga {
  titulo: string
  corpo: string
  tag?: string
  insistente?: boolean
  lembreteId?: string
  demandaId?: string
  token?: string
  acaoUrl?: string // endpoint da função acao-lembrete
  local?: boolean
}

const ICONE = new URL('icons/icon-192.png', self.registration.scope).href

async function mostrar(c: Carga) {
  const acoes = c.lembreteId
    ? [
        { action: 'concluir', title: '✓ Concluir' },
        { action: 'adiar', title: '⏰ Adiar 10 min' },
      ]
    : []
  await self.registration.showNotification(c.titulo, {
    body: c.corpo,
    icon: ICONE,
    badge: ICONE,
    tag: c.tag ?? c.lembreteId ?? 'fluxo',
    requireInteraction: !!c.insistente,
    data: c,
    actions: acoes, // botões: suportado no Chrome/Edge/Android
    renotify: true,
    vibrate: c.insistente ? [300, 120, 300, 120, 600] : [200],
  } as NotificationOptions)
}

self.addEventListener('push', (e) => {
  let c: Carga
  try {
    c = e.data!.json()
  } catch {
    c = { titulo: 'Fluxo', corpo: e.data?.text() ?? 'Você tem um lembrete' }
  }
  e.waitUntil(mostrar(c))
})

// Mensagens do app (modo local) pedindo para exibir notificação
self.addEventListener('message', (e) => {
  if (e.data?.tipo === 'notificar') e.waitUntil(mostrar(e.data.carga))
})

self.addEventListener('notificationclick', (e) => {
  const c = (e.notification.data ?? {}) as Carga
  const acao = e.action as 'concluir' | 'adiar' | ''
  e.notification.close()

  e.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })

      if (acao && c.lembreteId) {
        // Modo nuvem: resolve direto no servidor, sem abrir o app
        if (!c.local && c.acaoUrl && c.token) {
          try {
            await fetch(c.acaoUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: c.lembreteId, token: c.token, acao }),
            })
            janelas.forEach((j) => j.postMessage({ tipo: 'recarregar' }))
            return
          } catch {
            /* cai para o app */
          }
        }
        if (janelas.length) {
          janelas.forEach((j) => j.postMessage({ tipo: 'acao', acao, lembreteId: c.lembreteId, demandaId: c.demandaId }))
          return
        }
        await self.clients.openWindow(`${self.registration.scope}#acao=${acao}&l=${c.lembreteId}&d=${c.demandaId}`)
        return
      }

      const alvo = c.demandaId ? `${self.registration.scope}#d=${c.demandaId}` : self.registration.scope
      if (janelas.length) {
        const j = janelas[0] as WindowClient
        await j.focus()
        if (c.demandaId) j.postMessage({ tipo: 'abrir', demandaId: c.demandaId })
      } else {
        await self.clients.openWindow(alvo)
      }
    })(),
  )
})
