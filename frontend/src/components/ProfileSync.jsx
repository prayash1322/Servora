import { useAuth } from '@clerk/react'
import { AccessContext, useProfileRole } from '../lib/useProfileRole.js'
import { useEffect } from 'react'
import { providerOrigin } from '../lib/providerOrigin.js'

export default function ProfileSync({ children }) {
  const { sessionId, isSignedIn } = useAuth()
  const access = useProfileRole()
  const { role } = access
  useEffect(() => {
    if (!isSignedIn || !sessionId || role !== 'provider' || !providerOrigin ||
      providerOrigin === location.origin || location.pathname === '/sso-callback') return
    // Allow returning to the storefront without bouncing back to the portal.
    const key = 'servora-provider-redirect'
    if (sessionStorage.getItem(key) === sessionId) return
    sessionStorage.setItem(key, sessionId)
    location.replace(providerOrigin + '/')
  }, [isSignedIn, sessionId, role])
  return <AccessContext.Provider value={access}>{children}</AccessContext.Provider>
}
