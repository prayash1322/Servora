import { Checkbox } from '@animate-ui/react/primitives/base-ui/checkbox'
import { AnimateUIProvider } from '@animate-ui/react/provider'
import { Check, UserRound, BriefcaseBusiness } from 'lucide-react'
import { SignIn } from '@clerk/react'
import { providerOrigin } from '../lib/providerOrigin.js'
import Stepper, { Step } from '../../../packages/ui/Stepper.jsx'

const appearance = { elements: {
  rootBox: { width: '100%' },
  cardBox: { width: '100%', boxShadow: 'none' },
  card: { padding: '0.5rem', boxShadow: 'none' },
  footerAction: { display: 'none' },
  logoBox: { display: 'none' },
} }

export default function AccountSteps({signup,step,setStep,accepted,setAccepted,start,setSignup,role,chooseRole,providerEnabled}) {
  return <Stepper key={String(signup)} step={step} onStepChange={setStep} disableStepIndicators
    theme="light" frame={false} width={360} accentColor="#274690" showFooter={false}>
    <Step>
      <div className="role-picker">
        <button type="button" onClick={()=>chooseRole('customer')}><UserRound size={21}/>Customer</button>
        {providerEnabled && <button type="button" onClick={()=>chooseRole('provider')}><BriefcaseBusiness size={21}/>Provider</button>}
        <button type="button" className="store-text-link" onClick={()=>setSignup(!signup)}>
          {signup?'Already registered? Sign in':'Create an account'}
        </button>
      </div>
    </Step>
    <Step>
      <div className="role-picker account-details">
        <button type="button" className="store-text-link" onClick={()=>{setAccepted(false);setStep(1)}}>Change account type</button>
        {!signup && step === 2 && <>
          <SignIn routing="virtual" appearance={appearance}
            forceRedirectUrl={role === 'provider' ? providerOrigin + '/' : location.pathname + location.search}/>
          <button type="button" className="store-text-link" onClick={()=>setSignup(true)}>Create an account</button>
        </>}
        {signup && <>
        <AnimateUIProvider checkAnimation="draw">
          <div className="terms-row">
            <Checkbox.Root className="terms-box" checked={accepted} onCheckedChange={setAccepted} aria-label="Accept terms and conditions">
              <Checkbox.Indicator><Check size={15}/></Checkbox.Indicator>
            </Checkbox.Root>
            <span>I accept the <a href="/terms" target="_blank" rel="noreferrer">Terms and Conditions</a></span>
          </div>
        </AnimateUIProvider>
        <button type="button" className="store-button" disabled={!accepted} onClick={start}>Continue as {role}</button>
        </>}
      </div>
    </Step>
  </Stepper>
}
