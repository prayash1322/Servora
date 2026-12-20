import { useAccess } from '../lib/useProfileRole.js'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Toggle } from '@animate-ui/react/primitives/base-ui/toggle'
import { Check, ShoppingBag, Plus } from 'lucide-react'
import { CartContext, useCart } from '../lib/cart.js'
import { useServices } from '../hooks/useCatalog.js'


const CartDrawer = lazy(() => import('./CartDrawer.jsx'))
const SwipeToast = lazy(() => import('../../../packages/ui/SwipeToast.jsx'))

export function CartProvider({ children }) {
  const { canBook } = useAccess()

  const { data = [], isPending, isError, refetch } = useServices()
  const [ids, setIds] = useState(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem('sv-cart'))
      return Array.isArray(saved) ? [...new Set(saved.filter(id => typeof id === 'string'))].slice(0,20) : []
    } catch { return [] }
  })
  const [toast, setToast] = useState('')
  const [mounted, setMounted] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => { try { sessionStorage.setItem('sv-cart', JSON.stringify(ids)) } catch { /* memory only */ } }, [ids])
  const items = ids.map(id => data.find(s=>s.id === id)).filter(Boolean)
  function toggle(s) {
    if (!canBook) return
    const removing = ids.includes(s.id)
    if (!removing && items.length >= 20) return setToast('Cart limit reached')
    setIds(removing ? ids.filter(id=>id!==s.id) : [...items.map(i=>i.id),s.id])
    setToast(s.title + (removing ? ' removed' : ' added'))
  }
  function show() {
    if (!canBook) return
    setToast('')
    if (mounted) setOpen(true)
    else setMounted(true)
  }
  return <CartContext.Provider value={{ items, isPending, isError, refetch, toggle, clear:()=>setIds([]), show }}>
    {children}
    <Suspense fallback={null}>
    {canBook && toast && !open && <div className="sv-notice"><SwipeToast inline key={toast} title={toast} duration={2400} closeButton onClose={()=>setToast('')} /></div>}
    </Suspense>
    <Suspense fallback={<div className="sv-notice cart-opening" role="status">Opening cart…</div>}>
    {canBook && mounted && <CartDrawer {...{open,setOpen,setToast,items,ids,toggle,isPending,isError,refetch}}/>}
    </Suspense>
  </CartContext.Provider>
}

export function CartToggle({service, compact}) {
  const {items,toggle} = useCart()
  const { canBook } = useAccess()
  if (!canBook) return null
  const added = items.some(s => s.id === service.id)
  return <Toggle className={'cart-toggle'+(compact?' compact':'')} pressed={added} onPressedChange={()=>toggle(service)}
    aria-label={(added?'Remove from cart: ':'Add to cart: ')+service.title}>
    <span className={added ? 'cart-added' : undefined}>{added?<Check size={18}/>:compact?<Plus size={19}/>:<ShoppingBag size={17}/>}</span>
    {!compact && (added?'In cart':'Add to cart')}
  </Toggle>
}
