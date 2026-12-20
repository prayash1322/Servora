import { useAccess } from './lib/useProfileRole.js'
import { PageTransition } from '../../packages/ui/PageTransition'
import { CartProvider } from './components/Cart.jsx'
import { useState } from 'react'
import { Link, Outlet, useLocation, useNavigationType, ScrollRestoration } from 'react-router-dom'
import SiteHeader from './components/layout/SiteHeader.jsx'
import { useClerkValidation } from './hooks/useClerkValidation.js'

const storageKey = 'servora-service-area'

function storedArea() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey))
    return typeof value?.area === 'string' && typeof value?.city === 'string' && /^\d{6}$/.test(value.pinCode) ? value : null
  } catch {
    return null
  }
}

const App = () => {
  useClerkValidation()
  const { canBook } = useAccess()
  const action = useNavigationType()
  const location = useLocation()
  const [area, setArea] = useState(storedArea)

  function selectArea(value) {
    setArea(value)
    try { localStorage.setItem(storageKey, JSON.stringify(value)) } catch { /* Keep the choice for this visit. */ }
  }

  return <CartProvider><div className="storefront">
    <SiteHeader area={area} selectArea={selectArea} />
    <PageTransition pageKey={location.pathname} back={action === 'POP'}>
      <Outlet context={area} />
    </PageTransition>
    <ScrollRestoration/>
    <footer className="store-footer">
      <div className="store-frame">
        <Link to="/" className="store-footer-brand">Servora</Link>
        <nav aria-label="Footer navigation">
          <Link to="/terms">Terms and Conditions</Link>
          <Link to="/services">Browse services</Link>
          {canBook && <Link to="/my-bookings">My bookings</Link>}
        </nav>
      </div>
    </footer>
  </div></CartProvider>
}

export default App
