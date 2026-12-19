import { useEffect } from 'react'
import CatalogError from './catalog/CatalogError.jsx'
import { RowsSkeleton } from '../../../packages/ui/Skeletons.jsx'
import { Drawer } from '@animate-ui/react/primitives/base-ui/drawer'
import { X, Trash2, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cost } from '../lib/cart.js'
import { formatPrice } from '../lib/storeFormat.js'
import { serviceImage } from '../lib/serviceImages.js'

const slideIn = { duration: 0.36, ease: [0.22, 0.75, 0.22, 1] }
const slideOut = { duration: 0.26, ease: [0.4, 0, 0.65, 1] }
const fade = { duration: 0.24, ease: 'easeOut' }

export default function CartDrawer({open,setOpen,setToast,items,ids,toggle,isPending,isError,refetch}) {
  // Mount closed so the lazy drawer gets the same enter transition on the first click.
  useEffect(() => { setOpen(true) }, [setOpen])

  const total = items.reduce((sum,s)=>sum+cost(s),0)
  return (
    <Drawer.Root open={open} onOpenChange={value=>{setToast('');setOpen(value)}} swipeDirection="right">
      <Drawer.Portal>
        <Drawer.Backdrop className="sv-scrim" transition={fade} exitTransition={fade}/>
        <Drawer.Viewport className="cart-viewport">
        <Drawer.Popup className="cart-sheet" transition={slideIn} exitTransition={slideOut}>
          <Drawer.Content>
            <div className="store-section-head"><Drawer.Title>Your cart</Drawer.Title><Drawer.Close aria-label="Close cart" className="store-icon-button"><X size={20}/></Drawer.Close></div>
            {isError ? <CatalogError retry={refetch}/> : isPending && ids.length ? <RowsSkeleton count={Math.min(ids.length,4)} icon label="Loading cart"/> : items.length ? <>
              {items.length < ids.length && <p role="status">Unavailable services are excluded from this order.</p>}
              {items.map(s=><div className="cart-line" key={s.id}>
                {serviceImage(s.slug) && <img alt="" src={serviceImage(s.slug).full} loading="lazy"/>}
                <div>{s.title}<small>{formatPrice(cost(s))} · {s.estimatedMins} min</small></div>
                <button className="store-icon-button" aria-label={'Remove '+s.title} onClick={()=>toggle(s)}><Trash2 size={17}/></button>
              </div>)}
              <div className="cart-sum">Total <strong>{formatPrice(total)}</strong></div>
              <Drawer.Description>Includes {formatPrice(items.reduce((sum,s)=>sum+s.inspectionFee,0))} in inspection fees.</Drawer.Description>
              <Link to="/checkout" className="store-button" onClick={()=>setOpen(false)}>Schedule services <ArrowRight size={17}/></Link>
            </> : <Drawer.Description>{ids.length ? 'Your saved services are unavailable.' : 'Your cart is empty.'}</Drawer.Description>}
            <Link className="store-text-link" to="/services" onClick={()=>setOpen(false)}>{items.length?'Add another service':'Browse services'}</Link>
          </Drawer.Content>
        </Drawer.Popup>
      </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
