import NotFound from '../../../packages/ui/NotFound.jsx'
import AuthCallback from '../../../packages/ui/AuthCallback.jsx'
import { AccessSkeleton } from '../../../packages/ui/Skeletons.jsx'
import ThemeButton from '../../../packages/ui/ThemeButton.jsx'
import { lazy, startTransition, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider, useAuth } from '@clerk/react'
import AccountMenu from '../../../packages/ui/AccountMenu.jsx'
import { ClipboardCheck, LayoutDashboard, Wrench } from 'lucide-react'
import wordmark from '../../admin/public/servora-wordmark.webp'
import './styles.css'
const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
const Workspace = lazy(() => import('./Workspace.jsx'))

const portalViews = ['dashboard', 'jobs', 'verification']
const activeView = () => portalViews.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard'

const ServoraAuth = lazy(() => import('../../../packages/ui/ServoraAuth.jsx'))

function ProviderAccess() {
  const web = (import.meta.env.VITE_STOREFRONT_URL || (import.meta.env.DEV ? location.protocol+'//'+location.hostname+':5173' : '')).replace(/\/$/, '')
  return <main className="workspace">
    <section className="panel access" aria-label="Provider account">
      <Suspense fallback={<AccessSkeleton/>}>
        <ServoraAuth provider register={new URLSearchParams(location.search).has('register')} terms={web + '/terms'}/>
      </Suspense>
    </section>
  </main>
}

function ProviderGate({ children }) {
  const { getToken } = useAuth()
  const [state, setState] = useState('loading')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function check() {
      try {
        const token = await getToken()
        if (!token) throw new Error()
        const response = await fetch((import.meta.env.VITE_API_BASE_URL || '/api') + '/me/ensure', {
          method:'POST', headers:{ Authorization:'Bearer ' + token },
          signal:AbortSignal.any([controller.signal, AbortSignal.timeout(60000)]),
        })
        if (response.status === 403) return setState('blocked')
        if (!response.ok) throw new Error()
        const { user } = await response.json()
        if (!controller.signal.aborted) setState(user?.role === 'provider' ? 'provider' : 'blocked')
      } catch {
        if (!controller.signal.aborted) setState('error')
      }
    }
    check()
    return () => controller.abort()
  }, [getToken, revision])
  if (state === 'provider') return children
  if (state === 'loading') return <main className="workspace"><AccessSkeleton/></main>
  const web = import.meta.env.VITE_STOREFRONT_URL || (import.meta.env.DEV ? location.protocol+'//'+location.hostname+':5173' : '')
  return <main className="workspace"><section className="panel access">
    <AccountMenu/>
    {state === 'blocked' ? <>
      <h1>Provider account required</h1>
      {web && <a href={web}>Return to Servora</a>}
    </> : <>
      <p role="alert">Couldn’t check your account.</p>
      <button onClick={() => { setState('loading'); setRevision(n => n + 1) }}>Try again</button>
    </>}
  </section></main>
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
    <ProviderGate key={userId}><div className="sv-dashboard provider-shell">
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
        <header className="sv-dash-topbar"><span className="provider-context">Provider portal</span><ThemeButton/><AccountMenu /></header>
        <Suspense fallback={<AccessSkeleton/>}><Workspace key={userId} view={view} /></Suspense>
      </div>
    </div></ProviderGate>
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

const root = createRoot(document.getElementById('root'))
if (!['/', '/sso-callback'].includes(location.pathname)) {
  root.render(<main><NotFound back="Back to provider portal" /></main>)
} else root.render(publishableKey
  ? <ClerkProvider publishableKey={publishableKey} appearance={{ variables: { colorDanger: '#aa2436' } }}>{location.pathname === '/sso-callback' ? <AuthCallback/> : <Portal />}</ClerkProvider>
  : <main className="workspace"><section className="panel access"><h1>Provider sign-in</h1><p role="alert">Clerk sign-in is unavailable.</p></section></main>)
