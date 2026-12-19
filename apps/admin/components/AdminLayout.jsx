'use client'

import { AccessSkeleton } from '../../../packages/ui/Skeletons.jsx'
import { PageTransition } from '../../../packages/ui/PageTransition'
import ThemeButton from '../../../packages/ui/ThemeButton'

import { useLayoutEffect, useRef, useState } from 'react'
import CodeSlots from '../../../packages/ui/CodeSlots.jsx'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Eye, EyeOff, LayoutDashboard, RefreshCw } from 'lucide-react'
import { useFormValidation } from '../../../packages/theme/useFormValidation'
import { ArrowRight, BriefcaseBusiness, Catalog, LogOut, ShieldCheck } from './icons'
import { adminApi, adminError, adminSignInError, clearAdminSession, sessionKey } from '../lib/adminApi.js'
import { AdminButton } from './AdminButton'
import { LoginBackground } from './LoginBackground'
import { LoginGlass } from './LoginGlass'
import SpecularButton from './ui/SpecularButton'

function Brand({ large = false }) {
  return <Image src="/servora-wordmark.webp" className={large ? 'ops-logo ops-logo-large' : 'ops-logo'} alt="Servora" width={768} height={158} priority />
}

function AuthenticatorCode({ pending, validation }) {
  const container = useRef(null)
  const [size, setSize] = useState(40)
  const gap = 8
  useLayoutEffect(() => {
    const element = container.current
    const measure = () => setSize(Math.max(1, Math.floor((element.clientWidth - 5 * gap) / 6)))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  const error = validation.error('totpCode')
  return <>
    <div className="ops-code" ref={container}>
    <CodeSlots fieldId="admin-code" fieldName="totpCode" ariaLabel="Authenticator code"
      slotSize={size} gap={gap} radius={8} disabled={pending}
      slotColor="var(--sv-onyx)" inkColor="#e5edff" accentColor="#334a75" digitColor="#fff"
      fieldProps={validation.field('totpCode', error ? undefined : 'admin-code-help')}
      onChange={() => validation.clearError('totpCode')} />
    </div>
    {error || <p id="admin-code-help" className="ops-field-hint">Use the six-digit code from your authenticator app.</p>}
  </>
}

function AdminSignIn({ onSignedIn }) {
  const [codeAttempt, setCodeAttempt] = useState(0)
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const validation = useFormValidation({
    email: {
      required: 'Enter your email address.',
      invalid: 'Enter a valid email address.',
      check: (value) => value.split('@')[1]?.includes('.') ? '' : 'Enter a valid email address.',
    },
    password: { required: 'Enter your password.', preserveWhitespace: true },
    totpCode: { required: 'Enter your authenticator code.', invalid: 'Enter all six digits from your authenticator app.' },
  })

  async function submit(event) {
    event.preventDefault()
    if (pending) return
    setMessage('')
    if (!validation.validate(event.currentTarget)) return
    const form = new FormData(event.currentTarget)
    setPending(true)
    try {
      await adminApi.login({ email: form.get('email').trim(), password: form.get('password'), totpCode: form.get('totpCode') })
      const admin = await adminApi.session()
      if (admin) await onSignedIn(admin)
      else setMessage('Your browser did not keep the session. Open Servora and its API on the same site, then try again.')
    } catch (error) {
      if (error.response?.status === 401) setCodeAttempt(previous => previous + 1)
      setMessage(adminSignInError(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="ops-login">
      <LoginBackground />
      <main className="ops-login-main">
        <LoginGlass>
          <div className="ops-login-identity"><Brand large /></div>
          <h1>Operations sign-in</h1>
          <form className="ops-form" {...validation.formProps} onSubmit={submit} aria-busy={pending}>
            <label htmlFor="admin-email">Email address</label>
            <input id="admin-email" name="email" type="email" autoComplete="username" autoCapitalize="off" required {...validation.field('email')} />
            {validation.error('email')}
            <label htmlFor="admin-password">Password</label>
            <div className="ops-password" data-validation-target>
              <input id="admin-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required {...validation.field('password')} />
              <button type="button" className="ops-button ops-show-password"
                aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)} aria-controls="admin-password">
                {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </button>
            </div>
            {validation.error('password')}
            <label htmlFor="admin-code">Authenticator code</label>
            <AuthenticatorCode key={codeAttempt} pending={pending} validation={validation} />
            {message && <p className="ops-error" role="alert">{message}</p>}
            <SpecularButton type="submit" className="ops-sign-in-button" size="md" radius={8}
              tint="#6e8bd5" tintOpacity={0.23} lineColor="#dbe6ff" baseColor="#6a7a91"
              intensity={0.8} idleIntensity={0.25} glow={0.55} proximity={120} disabled={pending}>
              {pending ? 'Signing in…' : 'Sign in'}<ArrowRight size={16} aria-hidden="true" />
            </SpecularButton>
          </form>
        </LoginGlass>
      </main>
    </div>
  )
}

export default function AdminLayout({ children, hasSessionCookie = true }) {
  const client = useQueryClient()
  const pathname = usePathname()
  const session = useQuery({
    queryKey: sessionKey,
    queryFn: ({ signal }) => adminApi.session(signal),
    retry: false,
    // Render the sign-in form immediately for anonymous visits. Only the API can grant access.
    initialData: hasSessionCookie ? undefined : null,
    refetchOnMount: hasSessionCookie ? 'always' : false,
    refetchOnWindowFocus: 'always',
    refetchInterval: 30000,
  })

  async function onSignedIn(admin) {
    await client.cancelQueries({ queryKey: sessionKey })
    client.setQueryData(sessionKey, admin)
  }
  const logout = useMutation({
    mutationFn: async () => {
      try {
        await adminApi.logout()
      } catch (error) {
        if (error.response?.status !== 401) throw error
      }
    },
    onSuccess: async () => {
      await client.cancelQueries({ queryKey: sessionKey })
      clearAdminSession(client)
    },
  })

  if (session.isPending || session.isError) {
    return (
      <div className="ops ops-login">
        <div className="ops-login-scene" aria-hidden="true" />
        <main className="ops-login-main">
          <section className="ops-login-content ops-session" aria-busy={session.isFetching}>
            <div className="ops-login-identity"><Brand large /></div>
            {session.isPending ? <AccessSkeleton/> : (
              <>
                <h1>Couldn’t connect</h1>
                <p className="ops-muted" role="alert">The Servora API didn’t respond. Check that the backend is running, then try again.</p>
                <AdminButton className="ops-button ops-primary" icon={RefreshCw} disabled={session.isFetching} onClick={() => session.refetch()}>
                  Try again
                </AdminButton>
              </>
            )}
          </section>
        </main>
      </div>
    )
  }
  if (!session.data) return <div className="ops"><AdminSignIn onSignedIn={onSignedIn} /></div>

  return (
    <div className="ops ops-shell sv-dashboard">
      <a className="ops-skip sr-only focus:not-sr-only" href="#ops-content">Skip to content</a>
      <aside className="sv-dash-sidebar">
        <Link href="/" className="sv-dash-brand" aria-label="Servora Operations"><Brand /></Link>
        <nav className="sv-dash-nav" aria-label="Administration">
          <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}><LayoutDashboard size={16} aria-hidden="true" /> Overview</Link>
          <Link href="/providers" aria-current={pathname === '/providers' ? 'page' : undefined}><BriefcaseBusiness size={16} aria-hidden="true" /> Providers</Link>
          <Link href="/catalog" aria-current={pathname === '/catalog' ? 'page' : undefined}><Catalog size={16} aria-hidden="true" /> Service catalog</Link>
        </nav>
      </aside>
      <div className="sv-dash-stage">
        <header className="sv-dash-topbar">
          <span className="ops-topbar-title"><ShieldCheck size={15} aria-hidden="true" /> Servora Operations</span>
          <div className="ops-account"><ThemeButton/>
            <span className="ops-email">{session.data.email}</span>
            <AdminButton type="button" className="ops-button" icon={LogOut} disabled={logout.isPending} onClick={() => logout.mutate()}>{logout.isPending ? 'Signing out…' : 'Sign out'}</AdminButton>
          </div>
        </header>
        <PageTransition pageKey={pathname}>
        <main className="ops-content sv-dash-content" id="ops-content" tabIndex={-1}>
          {logout.isError && <p role="alert" className="ops-error">Couldn’t sign out. {adminError(logout.error)}</p>}
          {children}
        </main>
        </PageTransition>
      </div>
    </div>
  )
}
