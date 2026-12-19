'use client'
import { useLayoutEffect, useState } from 'react'
import { AnimateUIProvider } from '@animate-ui/react/provider'
import { ThemeToggler } from '@animate-ui/react/primitives/effects/theme-toggler'
import { Monitor, Sun, Moon } from 'lucide-react'
import './shared.css'

const modes = ['light', 'dark', 'system']
const key = 'servora-theme'

export default function ThemeButton() {
  const [theme, setTheme] = useState('light')
  const [system, setSystem] = useState('light')
  const resolved = theme === 'system' ? system : theme

  useLayoutEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const update = () => setSystem(media.matches ? 'dark' : 'light')
    update()
    try {
      const saved = localStorage.getItem(key)
      if (modes.includes(saved)) setTheme(saved)
    } catch { /* In-memory preference only. */ }
    media.addEventListener('change', update)
    return () => {
      media.removeEventListener('change', update)
      delete document.documentElement.dataset.servoraTheme
    }
  }, [])

  useLayoutEffect(() => {
    document.documentElement.dataset.servoraTheme = resolved
  }, [resolved])

  function save(value) {
    setTheme(value)
    try { localStorage.setItem(key, value) } catch { /* In-memory preference only. */ }
  }

  const next = modes[(modes.indexOf(theme) + 1) % modes.length]
  const Icon = theme === 'system' ? Monitor : theme === 'dark' ? Moon : Sun

  // Disable the primitive's document-wide wipe. Servora animates its own color tokens.
  return <AnimateUIProvider reducedMotion="always">
    <ThemeToggler theme={theme} resolvedTheme={resolved} setTheme={save}>
      {({toggleTheme}) => <button type="button" className="theme-toggle"
        aria-label={'Use ' + next + ' theme'} onClick={() => toggleTheme(next)}>
        <Icon key={theme} size={18} aria-hidden="true" />
      </button>}
    </ThemeToggler>
  </AnimateUIProvider>
}
