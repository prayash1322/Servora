import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { AccessSkeleton } from '../../../packages/ui/Skeletons.jsx'
import logo from '../assets/servora-wordmark-224.webp?no-inline'
const AccountSteps = lazy(() => import('./AccountSteps.jsx'))

export default function Account({label='Sign in', className='account-button', register=false}) {
  const dialog = useRef(null)
  const [opened,setOpened] = useState(() => register && new URLSearchParams(location.search).get('register') === '1')
  useEffect(() => {
    const url = new URL(location.href)
    if (!register || url.searchParams.get('register') !== '1') return
    url.searchParams.delete('register')
    history.replaceState(history.state, '', url)
    dialog.current.showModal()
  }, [register])
  return <>
    <button className={className} type="button" onClick={()=>{
      setOpened(true)
      dialog.current.showModal()
    }}>{label}</button>
    <dialog ref={dialog} className="store-location-dialog sv-auth" aria-label="Servora account" onClose={()=>setOpened(false)}>
      <div className="sa-top">
        <img src={logo} alt="Servora" width="100" height="21"/>
        <button type="button" className="store-icon-button" aria-label="Close" onClick={()=>dialog.current.close()}><X size={19}/></button>
      </div>
      {opened && <Suspense fallback={<AccessSkeleton/>}>
        <AccountSteps register={register}/>
      </Suspense>}
    </dialog>
  </>
}
