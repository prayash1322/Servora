import { lazy, Suspense, useRef, useState } from 'react'
import { useClerk } from '@clerk/react'
import { X } from 'lucide-react'
import { AccessSkeleton } from '../../../packages/ui/Skeletons.jsx'
import { providerOrigin } from '../lib/providerOrigin.js'
const AccountSteps = lazy(()=>import('./AccountSteps.jsx'))


export default function Account({label='Sign in', className='account-button', register=false}) {
  const dialog = useRef(null)
  const [opened,setOpened] = useState(false)
  const clerk = useClerk()
  const [signup,setSignup] = useState(register)
  const [step,setStep] = useState(1)
  const [accepted,setAccepted] = useState(false)
  const [role, setRole] = useState('customer')
  function chooseRole(next) {
    setRole(next)
    setAccepted(false)
    setStep(2)
  }
  function start() {
    if (!signup || !accepted) return
    dialog.current.close()
    const forceRedirectUrl = role === 'provider' ? providerOrigin + '/' : location.pathname + location.search
    clerk.openSignUp({ forceRedirectUrl, signInForceRedirectUrl: forceRedirectUrl })
  }
  return <>
    <button className={className} type="button" onClick={()=>{
      setOpened(true); setSignup(register); setStep(1); setAccepted(false); dialog.current.showModal()
    }}>{label}</button>
    <dialog ref={dialog} className="store-location-dialog sv-auth" data-login={step === 2 && !signup} aria-label="Servora account" onClose={()=>setOpened(false)}>
      <div className="store-section-head"><h2>{signup?'Create an account':step === 2 ? (role === 'provider' ? 'Provider sign-in' : 'Customer sign-in') : 'Sign in'}</h2>
        <button type="button" className="store-icon-button" aria-label="Close" onClick={()=>dialog.current.close()}><X size={19}/></button>
      </div>
      {opened && <Suspense fallback={<AccessSkeleton/>}>
        <AccountSteps {...{signup,step,setStep,accepted,setAccepted,start,setSignup,role,chooseRole}} providerEnabled={Boolean(providerOrigin)}/>
      </Suspense>}
    </dialog>
  </>
}
