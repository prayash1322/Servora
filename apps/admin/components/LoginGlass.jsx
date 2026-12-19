import { useId } from 'react'

// The red and green gradients bend the edges, with neutral channels in the center.
const edgeMap = 'data:image/svg+xml,' + encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">
    <defs>
      <linearGradient id="x">
        <stop stop-color="#ff0000"/><stop offset=".12" stop-color="#800000"/>
        <stop offset=".88" stop-color="#800000"/><stop offset="1" stop-color="#000000"/>
      </linearGradient>
      <linearGradient id="y" x2="0" y2="100%">
        <stop stop-color="#00ff00"/><stop offset=".12" stop-color="#008000"/>
        <stop offset=".88" stop-color="#008000"/><stop offset="1" stop-color="#000000"/>
      </linearGradient>
    </defs>
    <rect width="100" height="100" fill="url(#x)"/>
    <rect width="100" height="100" fill="url(#y)" style="mix-blend-mode:screen"/>
  </svg>`)

export function LoginGlass({ children }) {
  const filterId = `login-glass-${useId().replace(/[^\w-]/g, '')}`
  const wordmarkId = `${filterId}-wordmark`
  return (
    <div className="ops-login-content ops-login-glass" style={{
      '--ops-glass-filter': `url("#${filterId}")`,
      '--ops-glass-wordmark': `url("#${wordmarkId}")`,
    }}>
      <svg className="ops-glass-defs" aria-hidden="true" focusable="false">
        <defs>
          <filter id={filterId} x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" colorInterpolationFilters="sRGB">
            <feImage href={edgeMap} x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="edgeMap" />
            <feDisplacementMap in="SourceGraphic" in2="edgeMap" scale=".042" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id={wordmarkId} colorInterpolationFilters="sRGB">
            <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 .98  0 0 0 0 .985  .213 .715 .072 0 0" />
          </filter>
        </defs>
      </svg>
      {children}
    </div>
  )
}
