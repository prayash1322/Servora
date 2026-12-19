import { useId, useRef, useState } from 'react'
import { useClerk, useUser } from '@clerk/react'
import { BriefcaseBusiness, LogOut, Settings, UserRound } from 'lucide-react'
import './AccountMenu.css'

export default function AccountMenu({ providerUrl }) {
  const { user } = useUser()
  const clerk = useClerk()
  const menu = useRef(null)
  const id = useId()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const initials = [user?.firstName, user?.lastName].map(n => n?.[0]).join('').toUpperCase()

  async function signOut() {
    setBusy(true)
    setFailed(false)
    try {
      await clerk.signOut({ redirectUrl: '/' })
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }

  return <>
    <button type="button" className="sv-avatar" aria-label="Account menu" popoverTarget={id}
      onClick={event => {
        const { right, bottom } = event.currentTarget.getBoundingClientRect()
        menu.current.style.setProperty('--account-right', (document.documentElement.clientWidth - right) + 'px')
        menu.current.style.top = bottom + 10 + 'px'
      }}>
      {user?.hasImage ? <img src={user.imageUrl} alt="" /> : initials || <UserRound size={18}/>}
    </button>
    <div popover="auto" id={id} ref={menu} className="sv-account-menu">
      <div>
        <strong>{user?.fullName || user?.username || 'My account'}</strong>
        <small>{user?.primaryEmailAddress?.emailAddress}</small>
      </div>
      {providerUrl && <button type="button" disabled={busy} onClick={() => location.assign(providerUrl)}>
        <BriefcaseBusiness size={17}/> Provider portal
      </button>}
      <button type="button" disabled={busy} onClick={() => {
        menu.current.hidePopover()
        clerk.openUserProfile()
      }}><Settings size={17}/> Manage account</button>
      <button type="button" disabled={busy} onClick={signOut}>
        <LogOut size={17}/> {busy ? 'Signing out…' : 'Sign out'}
      </button>
      {failed && <div role="alert">Couldn’t sign out. Please try again.</div>}
    </div>
  </>
}
