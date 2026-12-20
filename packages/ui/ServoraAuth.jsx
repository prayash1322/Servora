import { useState, useRef } from 'react'
import { useSignIn, useSignUp } from '@clerk/react/legacy'
import { Checkbox } from '@animate-ui/react/primitives/base-ui/checkbox'
import { AnimateUIProvider } from '@animate-ui/react/provider'
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import CodeSlots from './CodeSlots.jsx'
import './ServoraAuth.css'

export default function ServoraAuth({ register = false, destination, terms = '/terms', provider = false, onBack, onRegister }) {
  const { signIn, setActive } = useSignIn()
  const { signUp } = useSignUp()
  const [page, setPage] = useState(register ? 'signup' : 'login')
  const [email, setEmail] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [show, setShow] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState({})
  const form = useRef(null)
  const signup = page === 'signup'
  const login = page === 'login'
  const verification = ['verify','reset','emailCode','second','totp'].includes(page)
  const titles = {
    login: provider ? 'Provider sign-in' : 'Sign in to Servora',
    signup: provider ? 'Create a provider account' : 'Create your account',
    forgot: 'Reset your password', reset: 'Choose a new password',
    emailCode: 'Check your email', verify: 'Verify your email',
    second: 'Confirm your sign-in', totp: 'Authenticator code',
  }
  function go(next) {
    setError({})
    setCode('')
    setShow(false)
    setPage(next)
    if (next === 'signup') setAccepted(false)
  }
  function fail(message, field) {
    setError({ message, field })
    const el = form.current?.elements.namedItem(field)
    el?.focus?.()
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const target = el?.closest?.('.sa-field') || form.current
      target?.animate([0,-4,4,-3,3,0].map(x=>({transform:'translateX('+x+'px)'})), {duration:250})
    }
  }
  async function run(action) {
    if (busy || !signIn || !signUp) return
    setBusy(true)
    setError({})
    try { await action() }
    catch (e) {
      const issue = e.errors?.[0]
      if ((signup || page === 'verify') && ['form_identifier_exists', 'external_account_exists'].includes(issue?.code)) {
        return go('existing')
      }
      const field = {identifier:'email',email_address:'email',password:'password',code:'code',first_name:'firstName',last_name:'lastName'}[issue?.meta?.paramName]
      fail(issue?.longMessage || issue?.message || 'Could not connect. Please try again.', field || (verification ? 'code' : undefined))
    } finally { setBusy(false) }
  }
  async function sendFactor(attempt, second = false) {
    const factors = second ? attempt.supportedSecondFactors : attempt.supportedFirstFactors
    const factor = factors?.find(f=>f.strategy === 'email_code')
    if (!factor) {
      if (second && factors?.some(f=>f.strategy === 'totp')) return go('totp')
      return fail('Email codes are unavailable. Try another sign-in method.')
    }
    const options = { strategy:'email_code', emailAddressId:factor.emailAddressId }
    if (second) await attempt.prepareSecondFactor(options)
    else await attempt.prepareFirstFactor(options)
    go(second ? 'second' : 'emailCode')
  }
  async function finish(attempt) {
    if (attempt.status === 'complete' && attempt.createdSessionId) {
      await setActive({ session:attempt.createdSessionId, ...(destination ? {redirectUrl:destination} : {}) })
    } else if (attempt.status === 'needs_second_factor') await sendFactor(attempt, true)
    else if (attempt.status === 'needs_first_factor') await sendFactor(attempt)
    else fail('Verification is incomplete. Please check your account details.')
  }
  function social(strategy) {
    if (signup && !accepted) return fail('Accept the terms to create your account.', 'terms')
    run(async()=>{
      sessionStorage.setItem('servora-auth-intent', signup ? 'signup' : 'login')
      await (signup ? signUp : signIn).authenticateWithRedirect({
        strategy, redirectUrl:'/sso-callback',
        redirectUrlComplete:destination || location.pathname + location.search,
        ...(signup ? {legalAccepted:true, unsafeMetadata:{signupRole:provider ? 'provider' : 'customer'}} : {}),
      })
    })
  }
  async function submit(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const emailAddress = email.trim()
    const password = data.get('password')
    const firstName = data.get('firstName')?.trim()
    const lastName = data.get('lastName')?.trim()
    const byCode = event.nativeEvent.submitter?.value === 'emailCode'
    if (signup && !firstName) return fail('Enter your first name.', 'firstName')
    if (signup && !lastName) return fail('Enter your last name.', 'lastName')
    if (!verification && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress)) return fail('Enter a valid email address.', 'email')
    if (verification && code.length !== 6) return fail('Enter all six digits.', 'code')
    if (!byCode && (signup || login || page === 'reset') && !password) return fail('Enter your password.', 'password')
    if (signup && !accepted) return fail('Accept the terms to create your account.', 'terms')
    await run(async()=>{
      if (signup) {
        const result = await signUp.create({emailAddress,password,firstName,lastName,legalAccepted:true,
          unsafeMetadata:{signupRole:provider ? 'provider' : 'customer'}})
        if (result.status === 'complete') return finish(result)
        await result.prepareEmailAddressVerification({strategy:'email_code'})
        return go('verify')
      }
      if (page === 'verify') return finish(await signUp.attemptEmailAddressVerification({code}))
      if (page === 'forgot') {
        await signIn.create({identifier:emailAddress,strategy:'reset_password_email_code'})
        return go('reset')
      }
      if (page === 'reset') return finish(await signIn.attemptFirstFactor({strategy:'reset_password_email_code',code,password}))
      if (page === 'emailCode') return finish(await signIn.attemptFirstFactor({strategy:'email_code',code}))
      if (page === 'second' || page === 'totp') return finish(await signIn.attemptSecondFactor({strategy:page === 'totp' ? 'totp' : 'email_code',code}))
      if (byCode) return sendFactor(await signIn.create({identifier:emailAddress}))
      return finish(await signIn.create({identifier:emailAddress,password}))
    })
  }
  function field(name,label,autoComplete,type='text') {
    const invalid = error.field === name
    return <div className="sa-field">
      <label>{label}
        <input name={name} autoComplete={autoComplete} type={type} aria-invalid={invalid}
          aria-describedby={invalid ? 'sa-error' : undefined}
          {...(name==='email' ? {value:email,onChange:e=>setEmail(e.target.value)} : {})}/>
      </label>
      {name==='password' && <button type="button" className="sa-eye" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(!show)}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button>}
    </div>
  }
  if (page === 'existing') return <div className="sa-form sa-existing">
    <h2>You already have an account</h2>
    <p>Sign in with {email.trim()} or use another email to create an account.</p>
    <button type="button" className="sa-submit" onClick={() => go('login')}>Sign in</button>
    <button type="button" className="sa-link" onClick={() => { setEmail(''); go('signup') }}>Use another email</button>
  </div>
  return <form className="sa-form" ref={form} noValidate onSubmit={submit} onInput={()=>setError({})}>
    {(!login && !signup || onBack) && <button type="button" className="sa-link sa-back" disabled={busy}
      onClick={()=>login || signup ? onBack() : go(page==='verify'?'signup':'login')}><ArrowLeft size={15}/>{login || signup?'Account type':'Back'}</button>}
    <h2>{titles[page]}</h2>
    <fieldset disabled={busy || !signIn || !signUp} key={page}>
      {(login || signup) && <>
        <div className="sa-pair">
          <button type="button" className="sa-social" onClick={()=>social('oauth_google')}><svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M22.6 12.2c0-.8 0-1.5-.2-2.2H12v4.3h6c-.3 1.4-1 2.5-2.2 3.3v2.8h3.6c2.1-2 3.2-4.8 3.2-8.2Z"/><path fill="#34a853" d="M12 23c3 0 5.5-1 7.4-2.6l-3.6-2.8a6.7 6.7 0 0 1-10-3.5H2v2.8A11 11 0 0 0 12 23Z"/><path fill="#fbbc05" d="M5.8 14.1a7 7 0 0 1 0-4.2V7.1H2a11 11 0 0 0 0 9.8Z"/><path fill="#ea4335" d="M12 5.4c1.7 0 3.1.6 4.3 1.7l3.2-3.2A11 11 0 0 0 2 7.1l3.8 2.8A6.5 6.5 0 0 1 12 5.4Z"/></svg>Google</button>
          <button type="button" className="sa-social" onClick={()=>social('oauth_apple')}><svg width="17" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17 1c.2 2.7-2 5.2-4.7 5.2C12 3.9 14.4 1 17 1ZM21 17c-.5 1.6-2.6 6-5 6-1.4 0-2-1-4-1s-2.7 1-4 1C5 23 2 17.2 2 12.8 2 9 4.5 6.5 7.6 6.5c1.7 0 3.2 1 4.3 1s3-1.2 4.8-1.1c2 .1 3.7.9 4.7 2.4-4.1 2.6-3.2 7 .6 8.2Z"/></svg>Apple</button>
        </div>
        <div className="sa-divider">or</div>
      </>}
      {signup && <div className="sa-pair">{field('firstName','First name','given-name')}{field('lastName','Last name','family-name')}</div>}
      {!verification && field('email','Email address','email','email')}
      {verification && <div className="sa-code">
        <p>{page==='totp'?'Enter the code from your authenticator.':'Enter the code sent to '+email.trim()+'.'}</p>
        <CodeSlots value={code} onChange={v=>{setCode(v);setError({})}}
          autoFocus={!busy} disabled={busy} slotSize={32} gap={6} radius={7}
          ariaLabel="Six-digit code" status={error.field==='code'?'error':'idle'}
          slotColor="var(--sa-slot)" inkColor="var(--sa-ink)" digitColor="#fff"
          accentColor="#274690" dangerColor="#b01c36"/>
      </div>}
      {(signup || login || page==='reset') && field('password',page==='reset'?'New password':'Password',login?'current-password':'new-password',show?'text':'password')}
      {login && <button type="button" className="sa-link sa-forgot" onClick={()=>go('forgot')}>Forgot password?</button>}
      {signup && <><div className="sa-terms"><AnimateUIProvider checkAnimation="draw"><Checkbox.Root name="terms" className="sa-check" aria-label="Accept terms and conditions" checked={accepted} onCheckedChange={v=>{setAccepted(v);setError({})}} aria-invalid={error.field==='terms'}><Checkbox.Indicator><Check size={15}/></Checkbox.Indicator></Checkbox.Root></AnimateUIProvider>
        <span>I accept the <a target="_blank" rel="noreferrer" href={terms}>Terms and Conditions</a></span></div><div id="clerk-captcha"/></>}
      {error.message && <div id="sa-error" role="alert">{error.message}</div>}
      <button type="submit" className="sa-submit">{busy?<LoaderCircle size={18}/>:<>{login?'Sign in':signup?'Create account':page==='forgot'?'Send reset code':page==='reset'?'Reset password':'Verify code'}<ArrowRight size={17}/></>}</button>
      {login && <button className="sa-link" type="submit" value="emailCode">Email me a sign-in code</button>}
      {(login || signup) && <div className="sa-alt">{login?'New to Servora?':'Already registered?'} <button type="button" className="sa-link" onClick={()=>login && onRegister ? onRegister() : go(login?'signup':'login')}>{login?'Create account':'Sign in'}</button></div>}
    </fieldset>
  </form>
}
