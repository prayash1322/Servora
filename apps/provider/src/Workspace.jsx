import { OverviewSkeleton, RowsSkeleton } from '../../../packages/ui/Skeletons.jsx'
import SquishSwitch from '../../../packages/ui/SquishSwitch.jsx'
import StatusMark from '../../../packages/ui/StatusMark.jsx'
import SwipeToast from '../../../packages/ui/SwipeToast.jsx'
import { useCallback, useEffect, useState } from 'react'
import { useAuth, useUser } from '@clerk/react'
import { RefreshCw } from 'lucide-react'
import { useFormValidation } from '../../../packages/theme/useFormValidation'
import axios from 'axios'
import { ProviderJobs } from './ProviderJobs'
import { ProviderDashboard } from './ProviderDashboard'
import { PageTransition } from '../../../packages/ui/PageTransition'

const api = axios.create({ baseURL: import.meta.env.VITE_API_BASE_URL || '/api', timeout: 20000 })
const types = [
  ['aadhaar', 'Aadhaar'], ['pan', 'PAN'], ['trade_certificate', 'Trade certificate'], ['police_verification', 'Police verification'],
]
const labels = { pending: 'Under review', approved: 'Verified', rejected: 'Rejected', suspended: 'Suspended' }
const listValues = (value) => [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))]

function failure(error) {
  if (error.response?.status === 401) return 'Your session expired. Sign in again.'
  if (error.response?.status >= 500 || !error.response) return 'Couldn’t reach Servora. Try again.'
  if (error.response?.status === 429) return 'Too many requests. Wait a few minutes and try again.'
  return error.response?.data?.error?.message || 'Couldn’t complete the request.'
}

function Status({ status, children }) {
  return <span className="status" data-status={status}><StatusMark size={14} status={status==='approved'?'done':status==='rejected'?'failed':'pending'}/> {children || labels[status]}</span>
}

function Profile({ provider, currentRole, busy, save }) {
  const validation = useFormValidation({
    tradeCategory: { required: 'Enter your trade.', invalid: 'Use 2 to 80 characters.', check: (value) => value.length < 2 ? 'Use at least 2 characters.' : '' },
    experienceYears: { required: 'Enter your years of experience.', invalid: 'Enter a whole number between 0 and 80.' },
    servicePinCodes: {
      required: 'Enter at least one service PIN code.',
      check(value) {
        const codes = listValues(value)
        return !codes.length || codes.length > 20 || codes.some((code) => !/^\d{6}$/.test(code))
          ? 'Enter up to 20 six-digit PIN codes, separated by commas.'
          : ''
      },
    },
  })
  function submit(event) {
    event.preventDefault()
    if (busy || !validation.validate(event.currentTarget)) return
    const form = new FormData(event.currentTarget)
    save({
      tradeCategory: form.get('tradeCategory').trim(),
      experienceYears: Number(form.get('experienceYears')),
      skills: listValues(form.get('skills')),
      servicePinCodes: listValues(form.get('servicePinCodes')),
    })
  }

  if (provider) return (
    <section className="profile-summary" aria-labelledby="profile-heading">
      <h2 id="profile-heading">Service profile</h2>
      <dl className="profile-details">
        <div><dt>Trade</dt><dd>{provider.tradeCategory}</dd></div>
        <div><dt>Experience</dt><dd>{typeof provider.experienceYears === 'number' ? provider.experienceYears + ' years' : 'Not available'}</dd></div>
        <div><dt>Service PIN codes</dt><dd>{provider.servicePinCodes?.join(', ') || 'Not available'}</dd></div>
        {provider.skills?.length > 0 && <div><dt>Skills</dt><dd>{provider.skills.join(', ')}</dd></div>}
      </dl>
    </section>
  )

  return (
    <section className="onboarding" aria-labelledby="profile-heading">
      <h2 id="profile-heading">Create your service profile</h2>
      {currentRole === 'customer' && <p className="muted">Saving this profile switches this account from customer to provider.</p>}
      <form {...validation.formProps} onSubmit={submit} className="form">
        <fieldset disabled={busy}>
          <div><label>Trade<input name="tradeCategory" minLength={2} maxLength={80} required {...validation.field('tradeCategory')} /></label>{validation.error('tradeCategory')}</div>
          <div><label>Years of experience<input name="experienceYears" type="number" min="0" max="80" required {...validation.field('experienceYears')} /></label>{validation.error('experienceYears')}</div>
          <div><label>Service PIN codes<input name="servicePinCodes" required {...validation.field('servicePinCodes', 'pin-help')} /></label>{validation.error('servicePinCodes')}<small id="pin-help">Separate six-digit PIN codes with commas.</small></div>
          <label>Skills <small>(optional)</small><input name="skills" placeholder="Leak detection, tap installation" /></label>
        </fieldset>
        <button type="submit" className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
      </form>
    </section>
  )
}

function Documents({ provider, documents, busy, upload }) {
  const [selection, setSelection] = useState(null)
  const [file, setFile] = useState(null)
  const validation = useFormValidation({ document: {
    required: 'Choose a file to upload.',
    check(_value, field) {
      const selectedFile = field.files[0]
      if (!selectedFile?.size) return 'Choose a file that isn’t empty.'
      if (selectedFile.size > 5 * 1024 * 1024) return 'Choose a file no larger than 5 MB.'
      if (!/\.(pdf|jpe?g|png)$/i.test(selectedFile.name)) return 'Choose a PDF, JPEG or PNG file.'
      return ''
    },
  } })
  const checklist = types.map(([type, name]) => {
    const document = documents.find((item) => item.documentType === type)
    return {
      type, name, document,
      canUpload: provider.verificationStatus === 'pending' && (!document || document.verificationStatus === 'rejected'),
    }
  })
  const selected = checklist.find((item) => item.type === selection && item.canUpload)

  return (
    <section className="documents" aria-labelledby="documents-heading">
      <header className="section-heading">
        <h2 id="documents-heading">Verification documents</h2>
        <span className="muted">{documents.length} submitted</span>
      </header>
      <table className="document-table" aria-labelledby="documents-heading">
        <thead><tr><th scope="col">Document</th><th scope="col">Status</th><th scope="col"><span className="visually-hidden">Action</span></th></tr></thead>
        <tbody>{checklist.map(({ type, name, document, canUpload }) => (
          <tr key={type} data-selected={selected?.type === type || undefined}>
            <th scope="row">
              {name}
              {document?.verificationStatus === 'rejected' && document.reviewReason && <small>{document.reviewReason}</small>}
            </th>
            <td><Status status={document?.verificationStatus}>{document?.verificationStatus === 'approved' ? 'Approved' : labels[document?.verificationStatus] || 'Not submitted'}</Status></td>
            <td>{canUpload && <button type="button" className="row-action" disabled={busy} aria-label={`${document ? 'Replace' : 'Add'} ${name}`} aria-expanded={selected?.type === type} onClick={() => {
              setFile(null)
              validation.reset()
              setSelection(selected?.type === type ? null : type)
            }}>{document ? 'Replace' : 'Add file'}</button>}</td>
          </tr>
        ))}</tbody>
      </table>
      {selected && <form className="upload-panel" key={selected.type} {...validation.formProps} onSubmit={async (event) => {
        event.preventDefault()
        if (busy || !validation.validate(event.currentTarget)) return
        if (await upload(selected.type, file)) {
          setFile(null)
          setSelection(null)
        }
      }}>
        <div className="section-heading"><h3>Upload {selected.name}</h3></div>
        <label className="file-picker" data-validation-target>
          <input type="file" name="document" accept=".pdf,.jpg,.jpeg,.png" aria-label={`${selected.name} file`} required disabled={busy} {...validation.field('document')} onChange={(event) => setFile(event.currentTarget.files[0] ?? null)} />
          <span className="file-action">Choose file</span>
          <span className="file-name">{file?.name || 'PDF, JPEG or PNG · Up to 5 MB'}</span>
        </label>
        {validation.error('document')}
        <div className="actions">
          <button type="submit" className="primary" disabled={busy}>Upload document</button>
          <button type="button" className="quiet" disabled={busy} onClick={() => { setFile(null); setSelection(null) }}>Cancel</button>
        </div>
      </form>}
    </section>
  )
}

export default function Workspace({ view }) {
  useEffect(() => {
    if (location.hash !== '#' + view) return
    document.getElementById('provider-content')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [view])
  const { getToken } = useAuth()
  const { user } = useUser()
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      try {
        const token = await getToken()
        if (!token) throw new Error('Session missing')
        const config = { signal: controller.signal, headers: { Authorization: `Bearer ${token}` } }
        const empty = { provider: null, documents: [] }
        const { data } = await api.get('/me', { ...config, timeout: 60_000 }).catch((error) => {
          if (error.response?.status === 404 && error.response.data?.error?.code === 'PROFILE_NOT_FOUND') return api.post('/me/ensure', {}, config)
          throw error
        })
        const result = data.user?.role === 'provider' ? await api.get('/providers/me', config).catch((error) => {
          if (error.response?.status === 404 && error.response.data?.error?.code === 'PROVIDER_PROFILE_NOT_FOUND') return { data: empty }
          throw error
        }) : { data: empty }
        if (!controller.signal.aborted) setProfile({ ...result.data, accountRole: data.user?.role })
      } catch (error) {
        if (!controller.signal.aborted) setError(failure(error))
      } finally {
        if (!controller.signal.aborted) setBusy(false)
      }
    }
    load()
    return () => controller.abort()
  }, [getToken, revision])

  async function change(task, message) {
    setBusy(true)
    setNotice(null)
    setError('')
    try {
      const token = await getToken()
      if (!token) throw new Error('Session missing')
      await task({ headers: { Authorization: `Bearer ${token}` } })
      setNotice({ message, view })
      setRevision((current) => current + 1)
      return true
    } catch (error) {
      setError(failure(error))
      setBusy(false)
      return false
    }
  }

  const listJobs = useCallback(async (view, page, signal) => {
    try {
      const token = await getToken()
      if (!token) throw new Error('Session missing')
      const { data } = await api.get('/provider/jobs', { params: { view, page }, signal, headers: { Authorization: `Bearer ${token}` } })
      return data
    } catch (error) {
      throw new Error(failure(error))
    }
  }, [getToken])

  async function changeJob(id, action, code) {
    try {
      const token = await getToken()
      if (!token) throw new Error('Session missing')
      const config = { headers: { Authorization: `Bearer ${token}` } }
      const path = `/provider/jobs/${id}/${action}`
      const { data } = action === 'accept' ? await api.patch(path, null, config) : await api.post(path, { code }, config)
      setRevision((value) => value + 1)
      return data
    } catch (error) {
      throw new Error(failure(error))
    }
  }

  const provider = profile?.provider
  const status = provider?.verificationStatus
  const verified = status === 'approved' && provider.isVerified
  return <PageTransition pageKey={view}><main className="sv-dash-content" id="provider-content" tabIndex={-1}>
    <div className="page-heading">
      <h1>{view === 'dashboard' ? 'Dashboard' : view === 'jobs' ? 'Jobs' : provider ? 'Verification' : 'Set up your profile'}</h1>
      {status && (view === 'verification' || (view === 'dashboard' && !verified)) && <div className="heading-controls">
        <Status status={status} />
        <button type="button" className="provider-icon-button" aria-label="Refresh workspace" title="Refresh workspace" disabled={busy} onClick={() => {
          setBusy(true)
          setNotice(null)
          setError('')
          setRevision((current) => current + 1)
        }}><RefreshCw size={17} aria-hidden="true" /></button>
      </div>}
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    {notice?.view === view && <SwipeToast title={notice.message} closeButton onClose={()=>setNotice(null)}/>}
    {!profile && (error ? <button onClick={() => { setError(''); setRevision(revision + 1) }}>Retry</button> : view === 'dashboard' ? <OverviewSkeleton/> : <RowsSkeleton label="Loading profile" icon/>)}
    {profile && view === 'dashboard' && <ProviderDashboard provider={provider} jobs={profile.jobs} documents={profile.documents || []}
      activeBookings={verified && <ProviderJobs listJobs={listJobs} changeJob={changeJob} refreshVersion={revision} />} />}
    {profile && view === 'jobs' && (verified
      ? <ProviderJobs listJobs={listJobs} changeJob={changeJob} refreshVersion={revision} />
      : <section className="provider-panel provider-empty"><h2>Provider approval required</h2><a href="#verification" className="provider-link">Review verification</a></section>)}
    {profile && view === 'verification' && <div className={provider ? 'workbench' : undefined}>
      {provider && <Documents provider={provider} documents={profile.documents || []} busy={busy} upload={async (type, file) => {
        const body = new FormData()
        body.set('documentType', type)
        body.set('document', file)
        return change((config) => api.post('/providers/kyc', body, config), 'Document submitted for review.')
      }} />}
      <div className={provider ? 'profile-rail' : undefined}>
        <Profile provider={provider} currentRole={profile.accountRole} busy={busy} save={(input) => {
          return change(async (config) => {
            await api.post('/me/sync', { name: user?.fullName || undefined, role: 'provider' }, config)
            await api.post('/providers/profile', input, config)
          }, 'Profile saved.')
        }} />
        {provider?.rejectionReason && status === 'rejected' && <section>
          <h2>Application rejected</h2><p>{provider.rejectionReason}</p>
        </section>}
        {status === 'approved' && provider.isVerified && <section>
          <h2>Availability</h2>
          <p className="muted">{provider.isAvailable ? 'Available for bookings' : 'Unavailable for bookings'}</p>
          <SquishSwitch width={45} height={24} trackColor="#a2aec1" trackOnColor="#274690" thumbColor="#fff" thumbOnColor="#fff" ariaLabel="Available for bookings"
            checked={provider.isAvailable} disabled={busy} onChange={() => change(
            (config) => api.patch('/providers/availability', { isAvailable: !provider.isAvailable }, config),
            'Availability updated.',
          )} />
        </section>}
      </div>
    </div>}
  </main></PageTransition>
}

