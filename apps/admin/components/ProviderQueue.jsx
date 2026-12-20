'use client'

import { RowsSkeleton } from '../../../packages/ui/Skeletons.jsx'

import { Fragment, useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ClipboardList, RefreshCw, Search } from 'lucide-react'
import { adminApi, adminError, clearAdminSession } from '../lib/adminApi.js'
import { AdminButton } from './AdminButton'
import { KycReview } from './KycReview'

const statuses = [
  ['pending', 'Pending'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
  ['suspended', 'Suspended'],
]
const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })
const ageFormat = new Intl.RelativeTimeFormat('en', { numeric: 'always' })

function waitingSince(date, now) {
  const hours = Math.max(0, Math.floor((now - new Date(date)) / 3600000))
  if (hours < 1) return 'Under 1 hour'
  return hours >= 24 ? ageFormat.format(-Math.floor(hours / 24), 'day') : ageFormat.format(-hours, 'hour')
}

export default function ProviderQueue() {
  const [status, setStatus] = useState('pending')
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState('')
  const [decisionNotice, setDecisionNotice] = useState('')
  const client = useQueryClient()
  const result = useQuery({
    queryKey: ['admin-data', 'providers', status],
    queryFn: ({ signal }) => adminApi.providers(status, signal),
    retry: false,
  })
  const unauthorized = result.error?.response?.status === 401
  useEffect(() => {
    if (unauthorized) clearAdminSession(client)
  }, [unauthorized, client])

  if (unauthorized) return null
  const allProviders = result.data?.providers || []
  const needle = search.trim().toLowerCase()
  const providers = allProviders.filter((item) => [item.tradeCategory, ...(item.servicePinCodes || []), ...(item.skills || [])].some((value) => value.toLowerCase().includes(needle)))
  const oldest = status === 'pending' && allProviders[0]?.createdAt

  return (
    <>
      <div className="ops-page-heading">
        <div>
          <h1>Provider applications</h1>
          <p>View incoming provider profiles and their verification status.</p>
        </div>
        <AdminButton className="ops-button" icon={RefreshCw} disabled={result.isFetching} onClick={() => result.refetch()}>Refresh</AdminButton>
      </div>
      {decisionNotice && <p className="ops-notice" role="status">{decisionNotice}</p>}
      {result.isSuccess && <div className="ops-queue-summary">
        <div><ClipboardList size={18} aria-hidden="true" /><strong>{allProviders.length}</strong> {status === 'pending' ? 'awaiting review' : status}</div>
        {oldest && <span>Oldest application <strong>{waitingSince(oldest, result.dataUpdatedAt)}</strong></span>}
      </div>}
      <section className="ops-panel" aria-label="Provider applications" aria-busy={result.isFetching}>
        <div className="ops-queue-toolbar">
        <div className="ops-filters" role="group" aria-label="Filter by verification status">
          {statuses.map(([id, label]) => (
            <AdminButton key={id} aria-pressed={status === id} onClick={() => { setStatus(id); setSelected(null) }}>
              {label}
            </AdminButton>
          ))}
        </div>
        <label className="ops-search"><Search size={16} aria-hidden="true" /><span className="sr-only">Search by trade, skill or PIN</span><input type="search" placeholder="Trade, skill or PIN" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        </div>
        {result.isPending ? <RowsSkeleton label="Loading applications" icon/>
          : result.isError ? <div className="ops-empty" role="alert">{adminError(result.error)}</div>
            : providers.length === 0 ? (
              <div className="ops-empty">
                <ClipboardList size={23} aria-hidden="true" />
                <h2>{needle && allProviders.length ? 'No matching applications' : `No ${status} applications`}</h2>
                <p>{needle && allProviders.length ? 'Try a different trade, skill or PIN code.' : status === 'pending' ? 'New provider profiles will appear here as they come in.' : 'This queue updates as application statuses change.'}</p>
              </div>
            ) : (
              <div className="ops-scroll">
                <table className="ops-table ops-provider-table">
                  <thead><tr><th scope="col">Trade</th><th scope="col">Experience</th><th scope="col">Service PIN codes</th><th scope="col">Applied</th><th scope="col"><span className="sr-only">Details</span></th></tr></thead>
                  <tbody>
                    {providers.map((provider) => (
                      <Fragment key={provider._id}>
                      <tr>
                        <th scope="row">{provider.tradeCategory}</th>
                        <td>{typeof provider.experienceYears === 'number' ? `${provider.experienceYears} yr` : 'Not available'}</td>
                        <td>{provider.servicePinCodes?.join(', ') || 'Not available'}</td>
                        <td>{provider.createdAt ? dateFormat.format(new Date(provider.createdAt)) : 'Not available'}</td>
                        <td><AdminButton className="ops-button" aria-expanded={selected === provider._id} aria-controls={selected === provider._id ? 'provider-details' : undefined} onClick={() => setSelected(selected === provider._id ? null : provider._id)}>{selected === provider._id ? 'Hide details' : 'View details'}</AdminButton></td>
                      </tr>
                      {selected === provider._id && (
                        <tr><td colSpan={5}>
                          <section className="ops-detail" id="provider-details" aria-labelledby="provider-detail-heading">
                            <h2 id="provider-detail-heading">{provider.tradeCategory} application</h2>
                            <dl>
                              <div><dt>Verification</dt><dd>{statuses.find(([id]) => id === provider.verificationStatus)?.[1]}</dd></div>
                              <div><dt>Skills</dt><dd>{provider.skills?.join(', ') || 'None listed'}</dd></div>
                              <div><dt>Customer rating</dt><dd>{provider.ratingSummary?.count
                                ? provider.ratingSummary.average.toFixed(1) + ' / 5 (' + provider.ratingSummary.count + ' ratings)' : 'No ratings yet'}</dd></div>
                              {provider.ratingSummary?.latest?.length > 0 && <div><dt>Latest scores, newest first</dt><dd>{provider.ratingSummary.latest.join(' · ')}</dd></div>}
                              <div><dt>Experience</dt><dd>{typeof provider.experienceYears === 'number' ? `${provider.experienceYears} yr` : 'Not available'}</dd></div>
                              <div><dt>Service PIN codes</dt><dd>{provider.servicePinCodes?.join(', ') || 'None listed'}</dd></div>
                              <div><dt>Applied</dt><dd>{provider.createdAt ? dateFormat.format(new Date(provider.createdAt)) : 'Not available'}</dd></div>
                              <div><dt>Last reviewed</dt><dd>{provider.reviewedAt ? dateFormat.format(new Date(provider.reviewedAt)) : 'Awaiting review'}</dd></div>
                              {provider.rejectionReason && <div><dt>Rejection reason</dt><dd>{provider.rejectionReason}</dd></div>}
                            </dl>
                            <KycReview provider={provider} onProviderReviewed={(message) => { setSelected(null); setDecisionNotice(message) }} />
                          </section>
                        </td></tr>
                      )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
      </section>
    </>
  )
}
