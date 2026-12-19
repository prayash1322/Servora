import { InlineSkeleton } from '../../../../packages/ui/Skeletons.jsx'
import { useLayoutEffect, useRef, useState } from 'react'
import { useAuth } from '@clerk/react'
import SlideCommit from '../../../../packages/ui/SlideCommit.jsx'
import Account from '../Account.jsx'
import { customerRequest } from '../../api/customerApi.js'
import { openTestCheckout } from '../../api/razorpay.js'
import { formatPrice } from '../../lib/storeFormat.js'

function PaymentSlider({total,pay}) {
  const container = useRef(null)
  const [width,setWidth] = useState(0)
  useLayoutEffect(()=>{
    const element = container.current
    const measure = () => setWidth(element.clientWidth)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return ()=>observer.disconnect()
  },[])
  return <div className="payment-slider" ref={container}>
    {width>0 && <SlideCommit label={'Slide to pay '+formatPrice(total)} width={width} height={52}
      radius={12} trackColor="#274690" handleColor="#ffffff" onConfirm={async()=>{
        await pay()
        // Only server verification may switch the surrounding view to paid.
        return false
      }}/>}
  </div>
}

export default function BookingPayment({ booking, draft, onPaid, onBusyChange, onCreated, onPriceChanged }) {
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const [created, setCreated] = useState(booking ?? null)
  const [state, setState] = useState({ busy: false, message: '', type: 'status' })
  const [verification, setVerification] = useState(null)
  const active = useRef(false)
  const total = created?.checkoutTotal ?? created?.totalAmount ?? draft?.totalAmount
  const serviceName = created?.checkoutSize > 1 ? created.checkoutSize+' services' : created?.serviceSnapshot?.title ?? draft?.title
  const payable = ['pending_payment', undefined].includes(created?.status)

  async function pay() {
    if (active.current) return
    active.current = true
    onBusyChange?.(true)
    setState({ busy: true, message: '', type: 'status' })
    try {
      let current = created
      if (!current) {
        const response = await customerRequest(getToken, 'POST', '/bookings', { data: draft.request })
        current = response.booking
        setCreated(current)
        onCreated?.(current)
        if (current.paymentStatus !== 'paid' && (current.checkoutTotal ?? current.totalAmount) !== total) {
          setState({ busy: false, message: 'The price changed. Review the updated total before continuing.', type: 'status' })
          return
        }
      }
      const bookingId = current.checkoutId ?? current._id
      if (current.paymentStatus === 'paid') return onPaid(current)
      if (verification) {
        const checked = await customerRequest(getToken, 'POST', '/payments/verify', { data: { bookingId, ...verification } })
        return onPaid(checked.booking)
      }
      const result = await customerRequest(getToken, 'POST', '/payments/create-order', { data: { bookingId } })
      if (result.payment?.status === 'paid') return onPaid(result.booking)
      const response = await openTestCheckout(result.order, serviceName)
      if (!response) {
        setState({ busy: false, message: 'Checkout closed. You can continue paying for this booking in My bookings.', type: 'status' })
        return
      }
      const evidence = {
        razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature,
      }
      setVerification(evidence)
      const checked = await customerRequest(getToken, 'POST', '/payments/verify', { data: { bookingId, ...evidence } })
      onPaid(checked.booking)
    } catch (error) {
      const problem = error.response?.data?.error
      if (problem?.code === 'PRICE_CHANGED' && onPriceChanged) {
        await onPriceChanged()
        return
      }
      setState({
        busy: false,
        message: problem?.code === 'PAYMENT_UNAVAILABLE' ? 'Razorpay test checkout is currently unavailable.'
          : problem?.message || (error.response ? 'Couldn’t confirm the payment. Try again.' : error.message),
        type: 'alert',
      })
    } finally {
      active.current = false
      onBusyChange?.(false)
      setState((previous) => ({ ...previous, busy: false }))
    }
  }

  if (!isLoaded) return <InlineSkeleton label="Loading checkout" height={52}/>
  if (!isSignedIn) return <Account className="store-button" label="Sign in to continue"/>
  if (!payable && created.paymentStatus !== 'paid') return <p role="status">This booking is closed for payment.</p>

  return <div className="checkout-payment">
    {!booking && created && <p className="checkout-reference">{created.bookingNumber}</p>}
    {verification ? <button className="store-button" disabled={state.busy} onClick={pay}>Check payment status</button> :
      <PaymentSlider total={total} pay={pay}/>}
    {state.message && <p className={`checkout-message checkout-message--${state.type}`} role={state.type}>{state.message}</p>}
  </div>
}
