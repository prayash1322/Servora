import { OverviewSkeleton, RowsSkeleton } from '../../../packages/ui/Skeletons.jsx'
import SquishSwitch from '../../../packages/ui/SquishSwitch.jsx'
import StatusMark from '../../../packages/ui/StatusMark.jsx'
import SwipeToast from '../../../packages/ui/SwipeToast.jsx'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@clerk/react'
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

function ServicePins({ validation, initial = [] }) {
  const [value, setValue] = useState(initial.join(', '))
  const [suggestions, setSuggestions] = useState([])
  const query = value.split(',').at(-1).trim()
  useEffect(() => {
    if (query.length < 2) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get('/locations/search', { params: { q: query }, signal: controller.signal })
        if (!controller.signal.aborted) setSuggestions(data.locations.slice(0, 8))
      } catch {
        if (!controller.signal.aborted) setSuggestions(null)
      }
    }, 220)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query])
  function update(next) {
    setSuggestions([])
    setValue(next)
  }
  return <div>
    <label>Service PIN codes<input name="servicePinCodes" required value={value}
      onChange={event => update(event.target.value)} placeholder="Area or PIN"
      {...validation.field('servicePinCodes', 'pin-help')} /></label>
    {validation.error('servicePinCodes')}
    <small id="pin-help">{suggestions ? 'Choose an area or enter PINs separated by commas.' : 'Search unavailable. Enter PINs manually.'}</small>
    <div className="pin-options">{suggestions?.map(({ pinCode, area }) =>
      <button type="button" key={pinCode + area} onClick={() => {
        const prefix = value.slice(0, value.lastIndexOf(',') + 1)
        update(listValues(prefix + pinCode).join(', ') + ', ')
      }}>{area} · {pinCode}</button>)}</div>
  </div>
}

function SkillField() {
  const [services, setServices] = useState([])
  useEffect(() => {
    const controller = new AbortController()
    api.get('/services', { signal: controller.signal })
      .then(({ data }) => setServices(data.services))
      .catch(() => {}) // Manual entry remains available when the catalog is offline.
    return () => controller.abort()
  }, [])
  return <div>
    {services.length > 0 && <fieldset className="service-skills">
      <legend>Service skills</legend>
      {services.map(service => <label key={service.id}>
        <input type="checkbox" name="catalogSkills" value={service.title} />
        {service.title}
      </label>)}
    </fieldset>}
    <label>Other skills (optional)
      <input name="skills" placeholder="Separate skills with commas" />
    </label>
  </div>
}

function TradeField({ validation }) {
  const [categories, setCategories] = useState([])
  useEffect(() => {
    const controller = new AbortController()
    api.get('/categories', { signal: controller.signal }).then(({ data }) => setCategories(data.categories)).catch(() => {})
    return () => controller.abort()
  }, [])
  return <div><label>Trade<input name="tradeCategory" list="trade-options" minLength={2} maxLength={80} required {...validation.field('tradeCategory')} /></label>
    <datalist id="trade-options">{categories.map(c => <option key={c.slug} value={c.name} />)}</datalist>
    {validation.error('tradeCategory')}</div>
}

function Profile({ provider, busy, save, saveAreas }) {
  const validation = useFormValidation({
    tradeCategory: { required: 'Enter your trade.', invalid: 'Use 2 to 80 characters.', check: (value) => value.length < 2 ? 'Use at least 2 characters.' : '' },
    experienceYears: { required: 'Enter your years of experience.', invalid: 'Enter a whole number between 0 and 80.' },
    servicePinCodes: {
      required: 'Enter at least one service PIN code.',
      check(value) {
        const codes = listValues(value)
        return !codes.length || codes.length > 20 || codes.some((code) => !/^[1-9]\d{5}$/.test(code))
          ? 'Enter up to 20 six-digit PIN codes, separated by commas.'
          : ''
      },
    },
  })
  function submit(event) {
    event.preventDefault()
    if (busy || !validation.validate(event.currentTarget)) return
    const form = new FormData(event.currentTarget)
    if (provider) return saveAreas(listValues(form.get('servicePinCodes')))
    save({
      tradeCategory: form.get('tradeCategory').trim(),
      experienceYears: Number(form.get('experienceYears')),
      skills: [...new Set([...form.getAll('catalogSkills'), ...listValues(form.get('skills'))])],
      servicePinCodes: listValues(form.get('servicePinCodes')),
    })
  }

  if (provider) return (
    <section className="profile-summary" aria-labelledby="profile-heading">
      <h2 id="profile-heading">Service profile</h2>
      <dl className="profile-details">
        <div><dt>Trade</dt><dd>{provider.tradeCategory}</dd></div>
        <div><dt>Experience</dt><dd>{typeof provider.experienceYears === 'number' ? provider.experienceYears + ' years' : 'Not available'}</dd></div>

        {provider.skills?.length > 0 && <div><dt>Skills</dt><dd>{provider.skills.join(', ')}</dd></div>}
      </dl>
      <form {...validation.formProps} onSubmit={submit} className="form">
        <ServicePins key={provider.servicePinCodes?.join()} validation={validation} initial={provider.servicePinCodes}/>
        <button className="primary" disabled={busy}>Save areas</button>
      </form>
    </section>
  )

  return (
    <section className="onboarding" aria-labelledby="profile-heading">
      <h2 id="profile-heading">Create your service profile</h2>
      <form {...validation.formProps} onSubmit={submit} className="form">
        <fieldset disabled={busy}>
          <TradeField validation={validation}/>
          <div><label>Years of experience<input name="experienceYears" type="number" min="0" max="80" required {...validation.field('experienceYears')} /></label>{validation.error('experienceYears')}</div>
          <ServicePins validation={validation}/>
          <SkillField/>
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
        const result = await api.get('/providers/me', config).catch((error) => {
          if (error.response?.status === 404 && error.response.data?.error?.code === 'PROVIDER_PROFILE_NOT_FOUND') return { data: empty }
          throw error
        })
        if (!controller.signal.aborted) setProfile(result.data)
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
      const { data } = ['accept','claim'].includes(action) ? await api.patch(path, null, config) : await api.post(path, { code }, config)
      setRevision((value) => value + 1)
      return data
    } catch (error) {
      if (action === 'claim' && error.response?.status === 409) throw new Error('This job is no longer available.')
      throw new Error(failure(error))
    }
  }

  const provider = profile?.provider
  const status = provider?.verificationStatus
  const verified = status === 'approved' && provider.isVerified
  const availabilitySwitch = verified && (
          <SquishSwitch width={45} height={24} trackColor="#a2aec1" trackOnColor="#274690" thumbColor="#fff" thumbOnColor="#fff" ariaLabel="Available for bookings"
            checked={provider.isAvailable} disabled={busy} onChange={() => change(
            (config) => api.patch('/providers/availability', { isAvailable: !provider.isAvailable }, config),
            'Availability updated.',
          )} />
  )
  return <PageTransition pageKey={view}><main className="sv-dash-content" id="provider-content" tabIndex={-1}>
    <div className="page-heading">
      <h1>{view === 'dashboard' ? 'Dashboard' : view === 'jobs' ? 'Jobs' : provider ? 'Verification' : 'Set up your profile'}</h1>
      {verified && view !== 'verification' && <div className="heading-controls">
        <span>{provider.isAvailable ? 'Available' : 'Offline'}</span>{availabilitySwitch}
      </div>}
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
        <Profile provider={provider} busy={busy} saveAreas={servicePinCodes =>
          change(config => api.patch('/providers/service-areas', { servicePinCodes }, config), 'Service areas saved.')} save={(input) => {
          return change(async (config) => {
            await api.post('/providers/profile', input, config)
          }, 'Profile saved.')
        }} />
        {provider?.rejectionReason && status === 'rejected' && <section>
          <h2>Application rejected</h2><p>{provider.rejectionReason}</p>
        </section>}
        {status === 'approved' && provider.isVerified && <section>
          <h2>Availability</h2>
          <p className="muted">{provider.isAvailable ? 'Available for bookings' : 'Unavailable for bookings'}</p>
          {availabilitySwitch}
        </section>}
      </div>
    </div>}
  </main></PageTransition>
}

