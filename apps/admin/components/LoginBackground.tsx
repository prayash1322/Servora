'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'

const WaveGridBackground = dynamic(() => import('./ui/wave-grid-background'), { ssr: false })

export function LoginBackground() {
  const [colors, setColors] = useState<{ base: string; crest: string } | null>(null)
  const [hidden, setHidden] = useState(false)

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 768px)')
    function sync() {
      if (preference.matches) {
        setColors(null)
        return
      }
      try {
        const context = document.createElement('canvas').getContext('webgl2')
        if (!context) return
        context?.getExtension('WEBGL_lose_context')?.loseContext()
        const palette = getComputedStyle(document.documentElement)
        setColors({
          base: palette.getPropertyValue('--sv-blue').trim(),
          crest: palette.getPropertyValue('--sv-snow').trim(),
        })
      } catch {
        setColors(null)
      }
    }
    sync()
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    function syncVisibility() { setHidden(document.hidden) }
    syncVisibility()
    document.addEventListener('visibilitychange', syncVisibility)
    return () => document.removeEventListener('visibilitychange', syncVisibility)
  }, [])

  return (
    <div className="ops-login-scene" aria-hidden="true">
      {colors && <WaveGridBackground
        gridSize={36}
        colorBase={colors.base}
        colorHigh={colors.crest}
        waveSpeed={3}
        waveAmplitude={0.29}
        waveWidth={4}
        paused={hidden}
        vignette={false}
      />}
    </div>
  )
}
