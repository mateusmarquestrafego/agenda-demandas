import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { iniciarTema } from './lib/tema'
import './index.css'

iniciarTema()
registerSW({ immediate: true })
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); (window as any).__eventoInstalar = e })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
