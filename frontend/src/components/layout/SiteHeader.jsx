import { InlineSkeleton } from '../../../../packages/ui/Skeletons.jsx'
import ThemeButton from '../../../../packages/ui/ThemeButton.jsx'
import { CalendarDays, House, LayoutGrid, ShoppingBag } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { lazy, Suspense, useSyncExternalStore } from 'react'
import { useAuth } from '@clerk/react'
import AccountMenu from '../../../../packages/ui/AccountMenu.jsx'
import { useAccess } from '../../lib/useProfileRole.js'
import { providerOrigin } from '../../lib/providerOrigin.js'
import PillNav from '../../../../packages/ui/PillNav.jsx'
import GradualBlur from '../../../../packages/ui/GradualBlur.jsx'
import Account from '../Account.jsx'
import { useCart } from '../../lib/cart.js'
import wordmark from '../../assets/servora-wordmark-224.webp?no-inline'
import ServiceLocation from './ServiceLocation.jsx'


const Dock = lazy(()=>import('../../../../packages/ui/Dock.jsx'))
const small = matchMedia('(max-width: 900px)')
const subscribe = fn => {small.addEventListener('change',fn);return ()=>small.removeEventListener('change',fn)}
const destinations = [
  { label:'Home', href:'/', icon:<House size={19}/> },
  { label:'Services', href:'/services', icon:<LayoutGrid size={19}/> },
  { label:'My bookings', href:'/my-bookings', icon:<CalendarDays size={19}/> },
]
function NavLink({href,...rest}) {return <Link to={href} {...rest}/>}
function Profile() {
  const {isLoaded,isSignedIn} = useAuth()
  const { role } = useAccess()
  if (isSignedIn) return <AccountMenu providerUrl={role === 'provider' ? providerOrigin : undefined}/>
  return <div className="auth-links">{isLoaded ? <>
    <Account/><Account label="Sign up" className="store-button register" register/>
  </> : <InlineSkeleton label="Loading account" width={32} height={32} circle/>}</div>
}
export default function SiteHeader({ area, selectArea }) {
  const {pathname} = useLocation()
  const navigate = useNavigate()
  const mobile = useSyncExternalStore(subscribe,()=>small.matches)
  const {items,show} = useCart()
  const { canBook } = useAccess()
  const links = canBook ? destinations : destinations.filter(item => item.href !== '/my-bookings')
  const dockLinks = canBook ? [...links, {label:'Cart',icon:<ShoppingBag size={18}/>} ] : links
  const active = pathname.startsWith('/services') ? '/services' : pathname
  return <>
    <header className="store-header">
      <GradualBlur position="top" height="100%" strength={1.2} layers={4} zIndex={-1}/>
      <div className="store-frame store-header-inner">
        <Link className="store-brand" to="/" aria-label="Servora home"><img src={wordmark} alt="" width="112" height="23" /></Link>
        <ServiceLocation location={area} selectLocation={selectArea} />
        <div className="nav-space"/>
        {!mobile && <PillNav items={links} activeHref={active} linkComponent={NavLink}
          surface="none" itemStyle="plain" bounce={0.08} stretch={0.18} hoverEffect="glide" indicator="pill" intro={false} collapse="never" size="sm"
          style={{'--pn-pill-shadow':'none','--pn-text':'var(--nav-text)','--pn-ring':'var(--sv-blue)'}}
          highlightColor="var(--nav-active)" highlightTextColor="var(--sv-blue)" textColor="var(--nav-text)"/>}
        <ThemeButton/>
        {canBook && <button type="button" aria-label={'Cart, '+items.length+(items.length===1?' service':' services')} className="store-icon-button bag" onClick={show}><ShoppingBag size={20}/>{!!items.length && <b>{items.length}</b>}</button>}
        {import.meta.env.VITE_CLERK_PUBLISHABLE_KEY && <Profile/>}
      </div>
    </header>
    {mobile && <Suspense fallback={null}><Dock frosted className="store-dock" theme="dark" accentColor="#ffffff" tiles={false} showLabels={false} baseItemSize={48} magnification={55} panelHeight={62} gap={13}
      items={dockLinks.map(item=>({
        label:item.label,active:item.href===active,onClick:item.href?()=>navigate(item.href):show,
        icon:item.icon
      }))}/></Suspense>}
  </>
}
