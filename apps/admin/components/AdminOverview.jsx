'use client'

import { OverviewSkeleton } from '../../../packages/ui/Skeletons.jsx'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CalendarDays, CreditCard, RefreshCw, ShieldCheck, Users } from 'lucide-react'
import { DashboardChart } from '../../../packages/theme/DashboardChart'
import { adminApi, adminError, clearAdminSession } from '../lib/adminApi.js'
import { AssignBooking } from './AssignBooking'

const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
const slotDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
const time = new Intl.DateTimeFormat('en-IN', { timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const eventDate = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
const number = new Intl.NumberFormat('en-IN')
const count = (value) => Number.isFinite(value) ? number.format(value) : 'Not available'

const bookingStatuses = {
  pending_payment: 'Awaiting payment', paid: 'Awaiting assignment', assigned: 'Assigned',
  on_the_way: 'On the way', in_progress: 'In progress', awaiting_completion_otp: 'Awaiting completion code', quote_pending: 'Awaiting quote approval',
  completed: 'Completed', cancelled: 'Cancelled',
}
const paymentStatuses = { created: 'Order created', unpaid: 'Unpaid', paid: 'Paid', failed: 'Failed', refunded: 'Refunded' }

function formatDate(value, formatter = date) {
  const parsed = new Date(value)
  return value && Number.isFinite(parsed.getTime()) ? formatter.format(parsed) : 'Not available'
}

function Status({ value, labels }) {
  return <span className="ops-overview-status" data-state={value}>{labels[value] ?? 'Unknown'}</span>
}

export default function AdminOverview() {
  const client = useQueryClient()
  const result = useQuery({
    queryKey: ['admin-data', 'overview'],
    queryFn: ({ signal }) => adminApi.overview(signal),
    refetchInterval: 60000,
    retry: false,
  })
  const unauthorized = result.error?.response?.status === 401
  useEffect(() => {
    if (unauthorized) clearAdminSession(client)
  }, [unauthorized, client])

  if (unauthorized) return null
  const overview = result.data

  return (
    <>
      <div className="ops-page-heading ops-overview-heading">
        <h1>Overview</h1>
        <div className="ops-actions">
          {overview && <span className="ops-overview-updated">Updated {time.format(result.dataUpdatedAt)} IST</span>}
          <button type="button" className="ops-button ops-refresh" aria-label="Refresh overview" title="Refresh overview" disabled={result.isFetching} onClick={() => result.refetch()}><RefreshCw size={17} aria-hidden="true" /></button>
        </div>
      </div>
      {result.isError && <p className="ops-error" role="alert">Couldn’t {overview ? 'refresh' : 'load'} the overview. {adminError(result.error)}</p>}
      {result.isPending && <OverviewSkeleton/>}
      {overview && <OverviewData {...overview} />}
    </>
  )
}

function OverviewData({ users, providers, bookings, payments }) {
  const [series, setSeries] = useState('bookings')
  const money = series === 'payments'
  const events = [
    ...(users?.recent ?? []).map(item => ({
      key: 'registration-' + item.id, at: item.createdAt, title: item.role === 'provider' ? 'Provider registered' : 'Customer registered',
      detail: item.displayName, icon: Users, tone: 'booking',
    })),
    ...bookings.recent.map((item) => ({
      key: `booking-${item.bookingNumber}`, at: item.createdAt, title: 'Booking created',
      detail: `${item.bookingNumber} · ${item.service || 'Service'}`, icon: CalendarDays, tone: 'booking',
    })),
    ...payments.recent.map((item) => ({
      key: `payment-${item.id}`, at: item.updatedAt, title: `Payment · ${paymentStatuses[item.status] || 'Updated'}`,
      detail: [item.bookingNumber, currency.format(item.amountInr)].filter(Boolean).join(' · '), icon: CreditCard,
      tone: item.status === 'paid' ? 'success' : item.status === 'failed' ? 'danger' : 'review',
    })),
  ].filter((item) => item.at).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 5)
  return (
    <div className="ops-overview">
      <dl className="sv-dash-metrics">
        <div className="sv-dash-metric"><dt><Users size={16} aria-hidden="true" />Registered users</dt><dd>{count(users?.total)}</dd><dd>{count(users?.customers)} customers · {count(users?.providers)} providers</dd></div>
        <div className="sv-dash-metric" data-tone="booking"><dt><CalendarDays size={16} aria-hidden="true" />Total bookings</dt><dd>{count(bookings.total)}</dd><dd>{count(bookings.completedCount)} completed · {count(bookings.assignmentCount)} to assign</dd></div>
        <div className="sv-dash-metric" data-tone="success"><dt><CreditCard size={16} aria-hidden="true" />Payments collected</dt><dd>{Number.isFinite(payments.paidInr) ? currency.format(payments.paidInr) : 'Not available'}</dd><dd>{count(payments.paidCount)} paid · {count(payments.openOrderCount)} unconfirmed</dd></div>
        <div className="sv-dash-metric" data-tone="review"><dt><ShieldCheck size={16} aria-hidden="true" />Pending approvals</dt><dd>{count(providers.pendingCount)}</dd><dd><Link href="/providers" className="ops-overview-link">Review providers <ArrowRight size={14} aria-hidden="true" /></Link></dd></div>
      </dl>
      <div className="ops-overview-insights">
        <section className="ops-panel" aria-labelledby="ops-trend">
          <header className="ops-overview-section">
            <div><h2 id="ops-trend">Marketplace activity</h2><small>Last 7 days · IST</small></div>
            <div className="ops-series" role="group" aria-label="Chart metric">
              <button type="button" data-tone="booking" aria-pressed={!money} onClick={() => setSeries('bookings')}>Bookings</button>
              <button type="button" data-tone="success" aria-pressed={money} onClick={() => setSeries('payments')}>Payments</button>
            </div>
          </header>
          <DashboardChart label={money ? 'Verified payment value' : 'Bookings created'} series={money ? payments.daily : bookings.daily} money={money} />
        </section>
        <section className="ops-panel" aria-labelledby="ops-activity">
          <header className="ops-overview-section"><h2 id="ops-activity">Recent activity</h2></header>
          {events.length ? <ol className="ops-activity-list">{events.map(({ key, at, title, detail, tone, icon: Icon }) => (
            <li key={key}>
              <span className="ops-activity-icon" data-tone={tone}><Icon size={15} aria-hidden="true" /></span>
              <div><strong>{title}</strong><span>{detail}</span><time dateTime={at}>{formatDate(at, eventDate)}</time></div>
            </li>
          ))}</ol> : <p className="ops-overview-empty">No recent activity.</p>}
        </section>
      </div>
      <div className="ops-overview-records">
        <section className="ops-panel" aria-labelledby="overview-bookings">
          <header className="ops-overview-section"><h2 id="overview-bookings">Recent bookings</h2></header>
          {bookings.recent.length === 0 ? <p className="ops-overview-empty">No bookings yet.</p> : (
            <table className="ops-table ops-overview-table" aria-labelledby="overview-bookings">
              <thead><tr><th scope="col">Booking</th><th scope="col">Slot</th><th scope="col">Status</th></tr></thead>
              <tbody>{bookings.recent.map((item) => (
                <tr key={item.bookingNumber}>
                  <th scope="row">{item.service || 'Service'}<small>{item.bookingNumber}</small></th>
                  <td>{formatDate(item.slotDate, slotDate)}<small>{item.slotTime}</small></td>
                  <td><Status labels={bookingStatuses} value={item.status} />{['paid','assigned','on_the_way'].includes(item.status) && item.id && <AssignBooking booking={item} />}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </section>
        <section className="ops-panel" aria-labelledby="overview-payments">
          <header className="ops-overview-section"><h2 id="overview-payments">Recent payments</h2></header>
          {payments.recent.length === 0 ? <p className="ops-overview-empty">No payment records yet.</p> : (
            <table className="ops-table ops-overview-table" aria-labelledby="overview-payments">
              <thead><tr><th scope="col">Booking</th><th scope="col">Amount</th><th scope="col">Status</th></tr></thead>
              <tbody>{payments.recent.map((item) => (
                <tr key={item.id}>
                  <th scope="row">{item.bookingNumber ?? 'Unavailable'}<small>{formatDate(item.updatedAt, slotDate)}</small></th>
                  <td className="ops-overview-amount">{currency.format(item.amountInr)}</td>
                  <td><Status labels={paymentStatuses} value={item.status} /></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </section>
      </div>
      <section className="ops-panel ops-review-summary" aria-labelledby="overview-providers">
        <header className="ops-overview-section">
          <h2 id="overview-providers">Provider approvals</h2>
          <Link href="/providers" className="ops-overview-link">Review applications <ArrowRight size={15} aria-hidden="true" /></Link>
        </header>
        {providers.oldest.length === 0 ? <p className="ops-overview-empty">No applications awaiting review.</p> : (
          <ul className="ops-overview-list">
            {providers.oldest.map((item) => (
              <li key={item.id}><strong>{item.trade}</strong><span>Submitted {formatDate(item.submittedAt)}</span></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
