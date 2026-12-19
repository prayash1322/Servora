import { AccessSkeleton } from '../../../packages/ui/Skeletons.jsx'
import ThemeButton from '../../../packages/ui/ThemeButton.jsx'
import { Checkbox } from '@animate-ui/react/primitives/base-ui/checkbox'
import { AnimateUIProvider } from '@animate-ui/react/provider'
import { Check } from 'lucide-react'
import { lazy, startTransition, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider, UserButton, useAuth, useClerk } from '@clerk/react'
import { ClipboardCheck, LayoutDashboard, Wrench } from 'lucide-react'
import wordmark from '../../admin/public/servora-wordmark.webp'
import './styles.css'
const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
const Workspace = lazy(() => import('./Workspace.jsx'))

const portalViews = ['dashboard', 'jobs', 'verification']
const activeView = () => portalViews.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard'

function ProviderAccess() {
  const [registering, setRegistering] = useState(() => new URLSearchParams(location.search).has('register'))
  const [accepted, setAccepted] = useState(false)
  const clerk = useClerk()
  const web = (import.meta.env.VITE_STOREFRONT_URL || (import.meta.env.DEV ? location.protocol+'//'+location.hostname+':5173' : '')).replace(/\/$/, '')
  function start() {
    if (registering && !accepted) return
    if (registering) clerk.openSignUp({ forceRedirectUrl: '/', signInForceRedirectUrl: '/' })
    else clerk.openSignIn({ forceRedirectUrl: '/', signUpForceRedirectUrl: '/' })
  }
  return <main className="workspace">
    <section className="panel access" aria-labelledby="provider-access-title">
      <h1 id="provider-access-title">{registering ? 'Create a provider account' : 'Provider sign-in'}</h1>
      {registering && <AnimateUIProvider checkAnimation="draw">
        <div className="provider-terms">
          <Checkbox.Root className="provider-check" checked={accepted} onCheckedChange={setAccepted} aria-label="Accept terms and conditions">
            <Checkbox.Indicator><Check size={16} strokeWidth={2.5} aria-hidden="true"/></Checkbox.Indicator>
          </Checkbox.Root>
          <span>I accept the <a href={web + '/terms'} target="_blank" rel="noreferrer">Terms and Conditions</a></span>
        </div>
      </AnimateUIProvider>}
      <button type="button" className="primary" disabled={registering && !accepted} onClick={start}>
        {registering ? 'Create account' : 'Sign in'}
      </button>
      <p>{registering ? 'Already registered? ' : 'New to Servora? '}
        <button type="button" className="quiet" onClick={() => { setAccepted(false); setRegistering(!registering) }}>
          {registering ? 'Sign in' : 'Create account'}
        </button>
      </p>
    </section>
  </main>
}

function Portal() {
  const { isLoaded, isSignedIn, userId } = useAuth()
  const [view, setView] = useState(activeView)
  useEffect(() => {
    const update = () => {
      if (location.hash && !portalViews.includes(location.hash.slice(1))) return
      startTransition(() => setView(activeView()))
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])

  if (isSignedIn) return (
    <div className="sv-dashboard provider-shell">
      <a href="#provider-content" className="provider-skip">Skip to content</a>
      <aside className="sv-dash-sidebar">
        <a className="sv-dash-brand" href="#dashboard" aria-label="Servora provider dashboard"><img src={wordmark} alt="Servora" width="106" height="22" /></a>
        <nav className="sv-dash-nav" aria-label="Provider workspace">
          <a href="#dashboard" aria-current={view === 'dashboard' ? 'page' : undefined}><LayoutDashboard size={17} aria-hidden="true" />Dashboard</a>
          <a href="#jobs" aria-current={view === 'jobs' ? 'page' : undefined}><Wrench size={17} aria-hidden="true" />Jobs</a>
          <a href="#verification" aria-current={view === 'verification' ? 'page' : undefined}><ClipboardCheck size={17} aria-hidden="true" />Verification</a>
        </nav>
      </aside>
      <div className="sv-dash-stage">
        <header className="sv-dash-topbar"><span className="provider-context">Provider portal</span><ThemeButton/><UserButton /></header>
        <Suspense fallback={<AccessSkeleton/>}><Workspace key={userId} view={view} /></Suspense>
      </div>
    </div>
  )
  return (
    <>
      <header className="site-header">
        <div className="brand"><img src={wordmark} alt="Servora" width="116" height="24" /><span>Provider portal</span></div>
      </header>
      {!isLoaded ? <main className="workspace"><AccessSkeleton/></main> :
        <ProviderAccess/>}
    </>
  )
}

createRoot(document.getElementById('root')).render(publishableKey
  ? <ClerkProvider publishableKey={publishableKey} appearance={{ variables: { colorDanger: '#aa2436' } }}><Portal /></ClerkProvider>
  : <main className="workspace"><section className="panel access"><h1>Provider sign-in</h1><p role="alert">Clerk sign-in is unavailable.</p></section></main>)
