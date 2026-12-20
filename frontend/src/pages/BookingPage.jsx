import NotFound from '../../../packages/ui/NotFound.jsx'
import CatalogError from '../components/catalog/CatalogError.jsx'
import { VisitSkeleton } from '../components/StoreSkeletons.jsx'
import Offer from '../components/Offer.jsx'
import { useRef, useState } from 'react'
import { useAuth } from '@clerk/react'
import { useQuery } from '@tanstack/react-query'
import { customerRequest } from '../api/customerApi.js'
import SquishSwitch from '../../../packages/ui/SquishSwitch.jsx'
import { cost, useCart } from '../lib/cart.js'
import Choice from '../components/Select.jsx'
import { ArrowLeft, ArrowRight, CalendarDays, CircleCheck, MapPin } from 'lucide-react'
import { Link, useLocation, useOutletContext, useParams } from 'react-router-dom'
import { useFormValidation } from '../../../packages/theme/useFormValidation'
import { catalogApi } from '../api/catalogApi.js'
import { useCoverage } from '../hooks/useCoverage.js'
import { addressError, cityError, pinError, normalizeAddress } from '../../../packages/validation/address.mjs'
import { useService } from '../hooks/useCatalog.js'
import { formatPrice } from '../lib/storeFormat.js'
import BookingPayment from '../components/booking/BookingPayment.jsx'

const dateFormat = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
const weekdayFormat = new Intl.DateTimeFormat('en-IN', { weekday: 'long', timeZone: 'Asia/Kolkata' })
const dateKey = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' })
const slots = [
  ['10:00', '10:00 am to 11:00 am'], ['12:00', '12:00 pm to 1:00 pm'],
  ['15:00', '3:00 pm to 4:00 pm'], ['17:00', '5:00 pm to 6:00 pm'],
]
const availableSlots = (day) => slots.filter(([time]) => Date.parse(`${dateKey.format(day)}T${time}:00+05:30`) > Date.now())
const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

export default function BookingPage() {
  return clerkKey ? <AccountBooking/> : <BookingForm/>
}

function AccountBooking() {
  const { isLoaded, userId, getToken } = useAuth()
  const area = useOutletContext()
  const pin = area?.pinCode
  const previous = useQuery({
    queryKey: ['last-address', userId, pin],
    queryFn: ({signal}) => customerRequest(getToken, 'GET',
      '/bookings/last-address' + (pin ? '?pinCode=' + encodeURIComponent(pin) : ''), {signal}),
    enabled: Boolean(isLoaded && userId),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  })
  if (!isLoaded || (userId && previous.isPending)) return <VisitSkeleton schedule/>
  const address = previous.data?.address
  const matches = address && (!area || (address.pinCode === pin && address.city.toLowerCase() === area.city.toLowerCase()))
  return <BookingForm key={JSON.stringify([userId, area?.area, pin])}
    previousAddress={matches ? address : null} addressUnavailable={previous.isError}/>
}

function BookingForm({ previousAddress, addressUnavailable }) {
  const { serviceId } = useParams()
  const cart = useCart()
  const area = useOutletContext()
  const { pathname } = useLocation()
  const { data: service, isPending, isError, refetch } = useService(serviceId)
  const [dates] = useState(() => {
    const now = Date.now()
    return Array.from({ length: 4 }, (_, index) => new Date(now + index * 86_400_000))
      .filter((day) => availableSlots(day).length).slice(0, 3)
  })
  const [times, setTimes] = useState({})
  const [shared, setShared] = useState(false)
  const items = serviceId ? (service ? [service] : []) : cart.items
  const [pinCode, setPinCode] = useState(area?.pinCode || previousAddress?.pinCode || '')
  const coverage = useCoverage(pinCode, items)
  const suggestions = useQuery({
    queryKey: ['service-locations', pinCode],
    queryFn: ({ signal }) => catalogApi.searchLocations(pinCode, signal),
    enabled: /^[1-9]\d{2,4}$/.test(pinCode),
    retry: false,
  })
  const appointments = items.map((item,i)=>{
    const options = dates.flatMap(day=>availableSlots(day).map(([start])=>({day,start})))
    return times[shared ? 0 : i] ?? options[shared ? 0 : i % options.length] ?? {}
  })
  const [coupon,setCoupon] = useState(null)
  const discount = coupon ? items.reduce((sum,s)=>sum+(!coupon.serviceId || s.id===coupon.serviceId ? Math.round(cost(s)*coupon.percent):0),0)/100 : 0
  const total = Math.round((items.reduce((sum,item)=>sum+cost(item),0)-discount)*100)/100
  const [review, setReview] = useState(null)
  const [saved, setSaved] = useState(null)
  const [paid, setPaid] = useState(null)
  const [busy, setBusy] = useState(false)
  const [scheduleError, setScheduleError] = useState('')
  const reviewHeading = useRef(null)
  const scheduleHeading = useRef(null)
  const validation = useFormValidation({
    line1: { required: 'Enter the service address.', check: addressError },
    city: { required: 'Enter your city.', check: cityError },
    pinCode: { required: 'Enter your PIN code.', invalid: 'Enter a six-digit PIN code.', check: pinError },
  })
  function submit(event) {
    event.preventDefault()
    if (appointments.some(({day,start})=>!day || !availableSlots(day).some(([v])=>v===start))) {
      setScheduleError('This time has passed. Choose another appointment.')
      return
    }
    if (!validation.validate(event.currentTarget) || !coverage.available) return
    const fields = new FormData(event.currentTarget)
    const address = { label: 'Service address', line1: normalizeAddress(fields.get('line1')), city: normalizeAddress(fields.get('city')), pinCode: fields.get('pinCode').trim() }
    const visits = items.map((item,i)=>({serviceId:item.id, expectedBasePrice:item.basePrice,
      expectedInspectionFee:item.inspectionFee, slotDate:dateKey.format(appointments[i].day),
      slotTime:slots.find(([v])=>v===appointments[i].start)[1]}))
    setReview({ address, items, total, discount, request: { coupon:coupon?.code, items:visits, address, checkoutRequestId:crypto.randomUUID() } })
    requestAnimationFrame(() => reviewHeading.current?.focus())
  }

  async function refreshPricing() {
    await (serviceId ? refetch() : cart.refetch())
    setReview(null)
    setScheduleError('Service pricing changed. Review your updated total before paying.')
    requestAnimationFrame(() => scheduleHeading.current?.focus())
  }

  if (!review && (serviceId ? isError : cart.isError)) return <main className="store-frame catalog-page">
    <CatalogError retry={serviceId ? refetch : cart.refetch}/>
  </main>
  if (serviceId ? isPending : cart.isPending) return <VisitSkeleton schedule/>
  if (!items.length && !review && serviceId) return <main id="main-content"><NotFound service /></main>
  if (!items.length && !review) return <main className="store-frame catalog-page"><h1>Your cart is empty</h1><Link className="store-text-link" to="/services">Browse services</Link></main>
  return <main className="store-frame catalog-page" id="main-content">
    <Link to={service ? `/services/${service.slug || service.id}` : "/services"} className="store-text-link"><ArrowLeft size={16} aria-hidden="true" />{service?.title || "Services"}</Link>
    <form className="store-detail-layout" hidden={Boolean(review)} {...validation.formProps} onSubmit={submit}>
      <section>
        <h1 ref={scheduleHeading} tabIndex={-1}>Schedule your visit</h1>
        {items.length>1 && <div className="same-slot"><SquishSwitch checked={shared} onChange={setShared} width={44} height={24}
          trackColor="#bcc6d5" trackOnColor="#274690" thumbColor="#fff" thumbOnColor="#fff" label="Use one appointment for all services" /></div>}
        {items.slice(0,shared?1:items.length).map((item,i)=>{
          const {day,start} = appointments[i]
          const update = (day,start)=>{setTimes({...times,[i]:{day,start}});setScheduleError('')}
          return <fieldset className="booking-fieldset" key={item.id}>
            <legend>{shared?'All services':item.title}</legend>
            <div className="visit-controls">
              <Choice label={'Date for '+item.title} options={dates.map(d=>[dateKey.format(d),weekdayFormat.format(d)+', '+dateFormat.format(d)])}
                value={day && dateKey.format(day)} onChange={key=>{
                  const d=dates.find(d=>dateKey.format(d)===key)
                  update(d,availableSlots(d)[0]?.[0])
                }}/>
              <Choice label={'Time for '+item.title} options={day?availableSlots(day):[]} value={start} onChange={v=>update(day,v)}/>
            </div>
          </fieldset>
        })}
        {scheduleError && <p className="sv-field-error" role="alert">{scheduleError}</p>}
        <div className="booking-fieldset booking-address">
          <label htmlFor="booking-address">Service address</label>
          {area && area.pinCode === pinCode && <p className="booking-area" id="booking-area">{area.area}, {area.city} {area.pinCode}</p>}
          {previousAddress && <p className="booking-area">From your last booking. Edit below if needed.</p>}
          {addressUnavailable && <p className="booking-area" role="status">Couldn’t load your saved address. Enter it below.</p>}
          <textarea id="booking-address" name="line1" required maxLength={300} autoComplete="street-address" defaultValue={previousAddress?.line1 || ''}
            {...validation.field('line1', area ? 'booking-area' : undefined)} placeholder="B-12, Green Park, Canal Road, Vesu" rows={3} />
          {validation.error('line1')}
          <div className="booking-address-fields">
            <div><label htmlFor="booking-city">City</label>
              <input key={area?.city} id="booking-city" name="city" autoComplete="address-level2" defaultValue={area?.city || previousAddress?.city || ''} maxLength={80} required {...validation.field('city')} />
              {validation.error('city')}</div>
            <div><label htmlFor="booking-pin">PIN code</label>
              <input key={area?.pinCode} id="booking-pin" name="pinCode" inputMode="numeric" autoComplete="postal-code" value={pinCode} list="pin-suggestions" onChange={event => setPinCode(event.target.value)}
                pattern="[0-9]{6}" maxLength={6} required {...validation.field('pinCode')} />
              <datalist id="pin-suggestions">{suggestions.data?.map(place =>
                <option key={place.area + place.pinCode} value={place.pinCode}>{place.area}</option>)}</datalist>
              {validation.error('pinCode')}</div>
            <div className="booking-area pin-status" role="status">{coverage.message}
              {coverage.retry && <button type="button" className="store-text-link" onClick={() => coverage.retry()}>Retry</button>}
            </div>
          </div>
        </div>
      </section>
      <aside className="store-summary">
        <h2>Your visit</h2>
        <Offer items={items} selected={coupon} onApply={setCoupon}/>
        <dl>{items.map(item=><div key={item.id}><dt>{item.title}</dt><dd>{formatPrice(cost(item))}</dd></div>)}
          {discount>0 && <div><dt>Discount</dt><dd>-{formatPrice(discount)}</dd></div>}
          <div className="store-summary-total"><dt>Total</dt><dd>{formatPrice(total)}</dd></div>
        </dl>
        <p className="checkout-note">Includes {formatPrice(items.reduce((sum,s)=>sum+s.inspectionFee,0))} in inspection fees</p>
        <button type="submit" disabled={Boolean(coverage.message) && !coverage.available} className="store-button">Review booking <ArrowRight size={17} aria-hidden="true" /></button>
      </aside>
    </form>
    {review && <section className="store-detail-layout checkout-review" aria-labelledby="booking-review-title">
      <div>
        <h1 id="booking-review-title" ref={reviewHeading} tabIndex={-1}>{paid ? 'Booking confirmed' : 'Review your booking'}</h1>
        <div className="checkout-visit">
          {paid && <p className="checkout-confirmed" role="status"><CircleCheck size={20} aria-hidden="true" />Payment confirmed · {paid.bookingNumber}</p>}
          {review.items.map((item,i)=><div key={item.id}><h2>{item.title}</h2>
            <p><CalendarDays size={18}/>{dateFormat.format(new Date(review.request.items[i].slotDate))} · {review.request.items[i].slotTime}</p></div>)}
          <p><MapPin size={18} aria-hidden="true" />{review.address.line1}, {review.address.city} {review.address.pinCode}</p>
        </div>
        {!saved && !paid && <button type="button" disabled={busy} className="store-text-link" onClick={() => {
          setReview(null)
          requestAnimationFrame(() => scheduleHeading.current?.focus())
        }}><ArrowLeft size={16} aria-hidden="true" />Edit appointment or address</button>}
      </div>
      <aside className="store-summary">
        <h2>{paid ? 'Payment summary' : 'Order summary'}</h2>
        <dl>
          {review.items.map(item=><div key={item.id}><dt>{item.title}</dt><dd>{formatPrice(cost(item))}</dd></div>)}
          {review.discount>0 && <div><dt>Discount</dt><dd>-{formatPrice(review.discount)}</dd></div>}
          <div className="store-summary-total"><dt>{paid?'Paid':'Total'}</dt><dd>{formatPrice(saved?.checkoutTotal ?? review.total)}</dd></div>
        </dl>
        {paid ? <Link to={`/my-bookings?booking=${paid.id || paid._id}`} className="store-button">View booking <ArrowRight size={17} aria-hidden="true" /></Link>
          : clerkKey ? <BookingPayment draft={{ title: review.items.map(s=>s.title).join(', '), totalAmount:review.total, request: review.request }}
              onPriceChanged={refreshPricing} returnPath={pathname} onPaid={value=>{setPaid(value);if(!serviceId)cart.clear()}} onBusyChange={setBusy} onCreated={setSaved} /> : <p role="status">Sign-in is currently unavailable.</p>}
      </aside>
    </section>}
  </main>
}
