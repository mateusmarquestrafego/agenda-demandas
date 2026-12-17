import { useEffect, useState } from 'react'

export type Tema = 'claro' | 'escuro' | 'sistema'

function aplicar(t: Tema) {
  const escuro = t === 'escuro' || (t === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', escuro)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', escuro ? '#0b0b14' : '#f6f6fb')
}

export function iniciarTema() {
  aplicar((localStorage.getItem('fluxo:tema') as Tema) || 'escuro')
}

export function useTema(): [Tema, (t: Tema) => void] {
  const [t, setT] = useState<Tema>(() => (localStorage.getItem('fluxo:tema') as Tema) || 'escuro')
  useEffect(() => {
    aplicar(t)
    localStorage.setItem('fluxo:tema', t)
    if (t !== 'sistema') return
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const h = () => aplicar('sistema')
    mq.addEventListener('change', h)
    return () => mq.removeEventListener('change', h)
  }, [t])
  return [t, setT]
}
