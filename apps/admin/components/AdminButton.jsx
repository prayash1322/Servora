'use client'

import { FlipText } from './ui/flip-text'
import { LiquidButton } from './ui/liquid-button'

export function AdminButton({ children, icon: Icon, className = '', type = 'button', ...props }) {
  const label = typeof children === 'string' ? children : undefined
  const primary = className.includes('ops-primary')
  return (
    <LiquidButton
      {...props}
      type={type}
      aria-label={props['aria-label'] || label}
      pressEffect={false}
      size="sm"
      className={`ops-animated-button ${className}`}
      textColor={primary ? 'var(--sv-snow)' : 'var(--button-text, var(--sv-onyx))'}
      activeTextColor={primary ? 'var(--sv-snow)' : 'var(--button-active-text, var(--sv-blue))'}
      fillColor={primary ? 'var(--sv-blue-hover)' : 'var(--button-fill, var(--sv-blue-tint))'}
      borderColor="currentColor"
      noiseFrequency="0.03 0.06"
    >
      {Icon && <Icon size={15} aria-hidden="true" />}
      {label ? <span aria-hidden="true" className="ops-button-label"><FlipText duration={.24} loop={false}>{label}</FlipText></span> : children}
    </LiquidButton>
  )
}
