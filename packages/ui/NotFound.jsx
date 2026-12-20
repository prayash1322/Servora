import './NotFound.css'

export default function NotFound({ service = false, back = 'Back to home' }) {
  return (
    <section className="sv-missing" aria-labelledby="missing-title">
      <svg viewBox="0 0 248 100" role="img" aria-label="404">
        <g fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
          <path d="M43 14 9 64h54M50 42v44M219 14l-34 50h54M226 42v44"/>
          <path d="M82 44 124 9l42 35M92 38v42q0 7 7 7h50q7 0 7-7V38" strokeWidth="7"/>
          <path d="M112 86V54h24v32" strokeWidth="5"/>
        </g>
        <circle cx="129" cy="71" r="3" fill="#d89227"/>
      </svg>
      <h1 id="missing-title">{service ? 'Service unavailable' : 'Page not found'}</h1>
      <p>{service ? 'This service is no longer listed. Explore other services near you.' : 'The link may be outdated. Check the address or head back.'}</p>
      <a href={service ? '/services' : '/'}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 12H4m7-7-7 7 7 7"/>
        </svg>
        {service ? 'Browse services' : back}
      </a>
    </section>
  )
}
