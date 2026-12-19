import { BookingsSkeleton } from '../components/StoreSkeletons.jsx'
import { InlineSkeleton } from '../../../packages/ui/Skeletons.jsx'
import { bookingGroups } from '../lib/bookingGroups.js'
import Choice from '../components/Select.jsx'
import BookingActions from '../components/booking/BookingActions.jsx'
import StatusMark from '../../../packages/ui/StatusMark.jsx'
import { useEffect, useState } from 'react'
import { useAuth } from '@clerk/react'
import { useQuery } from '@tanstack/react-query'
import { customerRequest } from '../api/customerApi.js'
import { formatPrice } from '../lib/storeFormat.js'
import { ArrowRight, CalendarDays, ChevronRight, ClipboardList, KeyRound, MapPin, ReceiptText, RefreshCw, WifiOff } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import BookingPayment from '../components/booking/BookingPayment.jsx'
import Account from '../components/Account.jsx'
import './my-bookings.css'

const stageLabels = {
  pending_payment: 'Payment pending',
  paid: 'Booking confirmed',
  assigned: 'Provider assigned',
  on_the_way: 'Provider on the way',
  in_progress: 'Work in progress',
  quote_pending: 'Quote awaiting approval',
  awaiting_completion_otp: 'Ready for your review',
  completed: 'Completed',
  cancelled: 'Cancelled',
}
const steps = [
  ['Booking confirmed', ['paid']],
  ['Provider assigned', ['assigned', 'on_the_way']],
  ['Work in progress', ['in_progress', 'quote_pending']],
  ['Review work', ['awaiting_completion_otp']],
  ['Completed', ['completed']],
]
const appointmentDate = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
const expiryDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })
const titleOf = (booking) => booking.serviceSnapshot?.title || 'Home service'

function appointment(booking) {
  const date = Date.parse(`${booking.slotDate}T00:00:00+05:30`)
  return [Number.isFinite(date) ? appointmentDate.format(date) : booking.slotDate, booking.slotTime].filter(Boolean).join(' · ')
}

function BookingProgress({ status }) {
  const progress = steps.findIndex(([, statuses]) => statuses.includes(status))
  if (progress < 0) return null
  return <ol className="mb-steps" aria-label="Booking progress">
    {steps.map(([label], index) => (
      <li key={label} data-reached={index <= progress} aria-current={index === progress ? 'step' : undefined}>
        <span className="mb-marker" aria-hidden="true" />{label}
      </li>
    ))}
  </ol>
}

function BookingCode({ stage, query }) {
  const [expiredValue, setExpiredValue] = useState(null)
  const entry = query.data
  const code = !query.isError && entry?.stage === stage && expiredValue !== entry?.expiresAt ? entry : null

  useEffect(() => {
    if (!code) return
    const timer = window.setTimeout(() => setExpiredValue(code.expiresAt), Math.max(0, Date.parse(code.expiresAt) - Date.now()))
    return () => window.clearTimeout(timer)
  }, [code])

  const starting = stage === 'start'
  return <section className="mb-code" aria-labelledby="booking-code-heading">
    <div>
      <h3 id="booking-code-heading"><KeyRound size={17} aria-hidden="true" />{starting ? 'Start code' : 'Completion code'}</h3>
      <p>{starting ? 'Share this with your provider when they arrive.' : 'Check the finished work before sharing this code with your provider.'}</p>
    </div>
    {code ? <div className="mb-code-value">
      <strong aria-label={code.code.split('').join(' ')}>{code.code}</strong>
      <small>Expires {expiryDate.format(new Date(code.expiresAt))} IST</small>
    </div> : <div className="mb-code-value" role="status">
      {query.isPending ? <InlineSkeleton label="Loading code" width={122} height={30}/> : query.isError ? 'Couldn’t load the code.' : starting ? 'Start code unavailable.' : 'Ask your provider for a new code.'}
      {!query.isPending && <button type="button" className="mb-link" onClick={() => query.refetch()}>Check again</button>}
    </div>}
  </section>
}

function groupTitle(group) {
  return group.lines.length > 1 ? group.lines.length+' services' : titleOf(group.booking)
}

function BookingDetails({ group, stage, code, refresh }) {
  const { booking, lines } = group
  const combined = lines.length > 1
  const commonTime = lines.every(line=>line.slotDate===booking.slotDate && line.slotTime===booking.slotTime)
  const address = booking.address
  const addressLine = [address?.line1, address?.city, address?.pinCode].filter(Boolean).join(', ')
  return <article className="mb-detail" aria-labelledby="selected-booking">
    <header>
      <p className="mb-reference">{booking.bookingNumber}</p>
      <h2 id="selected-booking">{groupTitle(group)}</h2>
      <p className="mb-state" data-status={booking.status}><StatusMark size={15} status={booking.status==='cancelled'?'failed':booking.paymentStatus==='paid'?'done':'pending'}/> {stageLabels[booking.status] || 'Booking received'}</p>
    </header>
    {stage && <BookingCode key={`${booking._id}:${stage}`} stage={stage} query={code} />}
    <dl className="mb-facts">
      {commonTime && <div><dt><CalendarDays size={16} aria-hidden="true" />Appointment</dt><dd>{appointment(booking)}</dd></div>}
      {addressLine && <div><dt><MapPin size={16} aria-hidden="true" />Service address</dt><dd>{addressLine}</dd></div>}
      {!combined && Number.isFinite(booking.totalAmount) && <div><dt><ReceiptText size={16} aria-hidden="true" />Service total</dt><dd>{formatPrice(booking.totalAmount)}</dd></div>}
    </dl>
    {combined && <dl className="mb-order">
      {lines.map(line=><div key={line._id}><dt>{titleOf(line)}{!commonTime && <small>{appointment(line)}</small>}</dt>
        <dd>{formatPrice(line.totalAmount)}</dd></div>)}
      <div className="mb-order-total"><dt>Order total</dt><dd>{formatPrice(booking.checkoutTotal)}</dd></div>
    </dl>}
    {booking.status === 'pending_payment' && booking.paymentStatus === 'unpaid' &&
      <BookingPayment booking={booking} onPaid={refresh} />}
    <BookingActions booking={booking} refresh={refresh}/>
    {booking.status !== 'completed' && <BookingProgress status={booking.status} />}
  </article>
}

function BookingsHeading({ children }) {
  return <header className="mb-heading"><h1>My bookings</h1>{children}</header>
}


function CustomerBookings({ userId, getToken }) {
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('booking')
  const setSelectedId = (id) => setParams({ booking: id }, { replace: true })

  const bookings = useQuery({
    queryKey: ['customer-bookings', userId],
    gcTime: 0,
    retry: false,
    refetchInterval: 25_000,
    queryFn: async ({ signal }) => (await customerRequest(getToken, 'GET', '/bookings', { signal })).bookings,
  })
  const groups = bookingGroups(bookings.data)
  const current = groups.find(group=>group.lines.some(line=>line._id===selectedId)) ?? groups[0]
  const selected = current?.booking
  const multipleBookings = groups.length > 1
  const stage = selected?.status === 'awaiting_completion_otp' ? 'completion'
    : ['assigned', 'on_the_way'].includes(selected?.status) ? 'start' : null
  const code = useQuery({
    queryKey: ['customer-booking-code', userId, selected?._id, stage],
    gcTime: 0,
    retry: false,
    enabled: Boolean(stage) && !bookings.isError,
    refetchInterval: 25_000,
    queryFn: async ({ signal }) => (await customerRequest(getToken, 'GET', `/bookings/${selected._id}/codes`, { signal })).code,
  })

  function refresh() {
    bookings.refetch()
    if (stage) code.refetch()
  }

  return <>
    <BookingsHeading>
      <div className="mb-controls">
        <button type="button" className="mb-icon-button" title="Refresh bookings" aria-label="Refresh bookings"
          aria-busy={bookings.isFetching || code.isFetching} disabled={bookings.isFetching || code.isFetching} onClick={refresh}>
          <RefreshCw size={18} aria-hidden="true" />
        </button>

      </div>
    </BookingsHeading>
    {bookings.isError && bookings.data && <p className="mb-refresh-warning" role="status">Couldn’t refresh your bookings. Try again when you’re connected.</p>}
    {bookings.isPending ? <BookingsSkeleton/>
      : bookings.isError && !bookings.data ? <section className="mb-message" aria-labelledby="mb-error-title">
        <div className="mb-message-icon"><WifiOff size={24} aria-hidden="true" /></div>
        <div className="mb-message-copy">
          <div role="alert"><h2 id="mb-error-title">Couldn’t load your bookings</h2>
            <p>{bookings.error.response?.status === 401 ? 'Your session expired. Sign in again.' : bookings.error.response?.data?.error?.message || 'Check your connection and try again.'}</p></div>
          <button type="button" className="store-button" disabled={bookings.isFetching} onClick={refresh}><RefreshCw size={16} aria-hidden="true" />Try again</button>
        </div>
      </section>
      : !selected ? <section className="mb-message" aria-labelledby="mb-empty-title">
        <div className="mb-message-icon"><ClipboardList size={24} aria-hidden="true" /></div>
        <div className="mb-message-copy">
          <h2 id="mb-empty-title">No bookings yet</h2>
          <p>Once you book a service, you can track your visit here.</p>
          <Link className="store-button" to="/services">Explore services <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </section>
      : <div className="mb-workspace" data-single={!multipleBookings || undefined}>
        {multipleBookings && <div className="mb-picker">
          <Choice label="Choose booking" value={selected._id} onChange={setSelectedId}
            options={groups.map(group=>[group.booking._id,groupTitle(group)+' · '+group.booking.bookingNumber])}/>
        </div>}
        {multipleBookings && <ul className="mb-list" aria-label="Your bookings">
          {groups.map(group => <li key={group.key}>
            <button type="button" aria-pressed={group.key===current.key} onClick={()=>setSelectedId(group.booking._id)}>
              <span className="mb-reference">{group.booking.bookingNumber}</span>
              <strong>{groupTitle(group)}</strong>
              <span>{appointment(group.lines[0])}</span>
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          </li>)}
        </ul>}
        <BookingDetails key={current.key} group={current} stage={stage} code={code} refresh={refresh} />
      </div>}
  </>
}

function BookingAccount() {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth()
  if (!isLoaded) return <><BookingsHeading /><BookingsSkeleton/></>
  if (!isSignedIn) return <div className="mb-sign-in">
    <h1>My bookings</h1>
    <Account className="store-button" label="Sign in to see bookings" />
  </div>
  return <CustomerBookings key={userId} userId={userId} getToken={getToken} />
}

export default function MyBookingsPage() {
  const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
  return <main className="my-bookings">
    {publishableKey ? <BookingAccount /> : <div className="mb-message" role="status"><h1>My bookings</h1><p>Sign-in is currently unavailable.</p></div>}
  </main>
}
