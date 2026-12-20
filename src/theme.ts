import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

// Saved choice, otherwise whatever the OS asks for
function initial(): Theme {
  try {
    const saved = localStorage.getItem('theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch { /* storage unavailable */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

let current = initial()
document.documentElement.dataset.theme = current
const listeners = new Set<() => void>()

export function setTheme(th: Theme) {
  current = th
  document.documentElement.dataset.theme = th
  try { localStorage.setItem('theme', th) } catch { /* storage unavailable */ }
  listeners.forEach(f => f())
}

export const getTheme = () => current

export function useTheme() {
  return useSyncExternalStore(f => { listeners.add(f); return () => listeners.delete(f) }, getTheme)
}
