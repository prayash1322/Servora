import { DashboardChart } from '../../../packages/theme/DashboardChart'

const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
export const bookingLabels = {
  available: 'New request', assigned: 'Assigned', on_the_way: 'On the way', in_progress: 'In progress', awaiting_completion_otp: 'Awaiting completion code',
  quote_pending: 'Quote pending', completed: 'Completed', cancelled: 'Cancelled',
}

export function formatSlot(value) {
  const date = new Date(value)
  return value && Number.isFinite(date.getTime()) ? shortDate.format(date) : 'Not available'
}

export function ProviderDashboard({ provider, jobs, documents, activeBookings }) {
  if (!provider) return (
    <section className="provider-panel provider-empty">
      <h2>Finish setting up your profile</h2>
      <a className="provider-link" href="#verification">Create service profile</a>
    </section>
  )

  const verified = provider.verificationStatus === 'approved' && provider.isVerified
  const approvedDocuments = documents.filter((item) => item.verificationStatus === 'approved').length
  const availability = verified ? provider.isAvailable ? 'Available' : 'Unavailable'
    : provider.verificationStatus === 'pending' ? 'Pending review' : 'Unavailable'

  return (
    <div className="provider-board">
      {provider.verificationStatus === 'suspended' && <section className="provider-panel" role="alert">
        <h2>Provider access suspended</h2><p>{provider.suspensionReason}</p>
      </section>}
      {activeBookings}
      <dl className="sv-dash-metrics">
        <div className="sv-dash-metric" data-tone="booking"><dt>Active jobs</dt><dd>{jobs?.active ?? 0}</dd><dd>Assigned or in progress</dd></div>
        <div className="sv-dash-metric" data-tone="success"><dt>Completed jobs</dt><dd>{jobs?.completed ?? 0}</dd><dd>All time</dd></div>
        {verified ? <div className="sv-dash-metric" data-tone="review"><dt>Customer rating</dt>
          <dd>{jobs?.ratings ? jobs.ratings.average.toFixed(1) + ' / 5' : 'Unrated'}</dd>
          <dd>{jobs?.ratings ? jobs.ratings.count + ' ratings · Latest first: ' + jobs.ratings.latest.join(', ') : 'No ratings yet'}</dd></div>
          : <div className="sv-dash-metric" data-tone="review"><dt>Documents approved</dt><dd>{approvedDocuments}</dd><dd>{documents.length} submitted</dd></div>}
        <div className="sv-dash-metric"><dt>Availability</dt><dd className="provider-metric-state">{availability}</dd><dd><a className="provider-link" href="#verification">{verified ? 'Manage availability' : 'Review verification'}</a></dd></div>
      </dl>
      <section className="provider-panel" aria-labelledby="provider-activity">
        <header className="section-heading"><div><h2 id="provider-activity">Assignment activity</h2><small>Last 7 days · IST</small></div></header>
        <DashboardChart label="Assignments received" series={jobs?.daily} />
      </section>
    </div>
  )
}
