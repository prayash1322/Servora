import { useState } from 'react'
import { AuthenticateWithRedirectCallback } from '@clerk/react'
import { useSignUp } from '@clerk/react/legacy'
import './ServoraAuth.css'

export default function AuthCallback() {
  const { isLoaded, signUp } = useSignUp()
  const [confirmed, setConfirmed] = useState(false)
  const registering = sessionStorage.getItem('servora-auth-intent') === 'signup'
  if (!isLoaded) return null

  // Let Clerk finish the verified social sign-in only after the user chooses it.
  const external = signUp?.verifications?.externalAccount
  const existing = external?.status === 'transferable' || external?.error?.code === 'external_account_exists'
  if (registering && !confirmed && existing) {
    return <main className="sa-callback">
      <div className="sa-form sa-existing">
        <h2>You already have an account</h2>
        <p>This account is linked to Servora. Would you like to sign in?</p>
        <button type="button" className="sa-submit" onClick={() => setConfirmed(true)}>Sign in</button>
        <button type="button" className="sa-link" onClick={() => {
          sessionStorage.removeItem('servora-auth-intent')
          location.replace('/?register=1')
        }}>Use another account</button>
      </div>
    </main>
  }
  return <AuthenticateWithRedirectCallback transferable={registering}/>
}
