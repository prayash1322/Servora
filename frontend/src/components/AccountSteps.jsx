import { useState } from 'react'
import { UserRound, BriefcaseBusiness } from 'lucide-react'
import { providerOrigin } from '../lib/providerOrigin.js'
import Stepper, { Step } from '../../../packages/ui/Stepper.jsx'
import ServoraAuth from '../../../packages/ui/ServoraAuth.jsx'

export default function AccountSteps({register}) {
  const [signup, setSignup] = useState(register)
  const [role, setRole] = useState('')
  if (!signup) return <>
    <ServoraAuth onRegister={()=>setSignup(true)}/>
    {providerOrigin && <a className="sa-provider" href={providerOrigin + '/'}><BriefcaseBusiness size={16}/>Provider sign-in</a>}
  </>
  return <Stepper step={role ? 2 : 1} onStepChange={step=>{if(step===1)setRole('')}} disableStepIndicators
    theme="light" frame={false} width="100%" accentColor="#274690" showFooter={false}>
    <Step>
      <div className="role-picker">
        <h2>Create an account</h2>
        <button type="button" onClick={()=>setRole('customer')}><UserRound size={21}/>Customer</button>
        {providerOrigin && <button type="button" onClick={()=>setRole('provider')}><BriefcaseBusiness size={21}/>Provider</button>}
        <button type="button" className="store-text-link" onClick={()=>setSignup(false)}>Already registered? Sign in</button>
      </div>
    </Step>
    <Step>
      {role && <ServoraAuth register provider={role==='provider'} onBack={()=>setRole('')}
        destination={role==='provider' ? providerOrigin+'/' : undefined}/>}
    </Step>
  </Stepper>
}
