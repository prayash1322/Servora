import { RowsSkeleton } from '../../../packages/ui/Skeletons.jsx'
import CodeSlots from '../../../packages/ui/CodeSlots.jsx'
import { Fragment, useEffect, useRef, useState } from 'react'
import { ArrowRight, CalendarDays, Check, ClipboardList, KeyRound, RefreshCw } from 'lucide-react'
import { useFormValidation } from '../../../packages/theme/useFormValidation'
import { bookingLabels, formatSlot } from './ProviderDashboard'

const actions = {
  available: { key: 'claim', label: 'Accept job' },
  assigned: { key: 'accept', label: 'Accept job' },
  on_the_way: { key: 'start', label: 'Start job', codeLabel: 'Start code', prompt: 'Ask the customer for the start code in My bookings.' },
  in_progress: { key: 'request-completion', label: 'Mark work finished', prompt: 'This gives the customer a code to confirm the finished work.' },
  awaiting_completion_otp: { key: 'complete', label: 'Complete job', codeLabel: 'Completion code', prompt: 'Ask the customer for their code after they check the work.' },
}

const expiredAction = { key: 'request-completion', label: 'Request new code', prompt: 'The previous code expired. Generate a new one for the customer.' }
const jobAction = (job, now) => job.status === 'awaiting_completion_otp' && Date.parse(job.completionCodeExpiresAt) <= now
  ? expiredAction
  : actions[job.status]

export function ProviderJobs({ listJobs, changeJob, refreshVersion }) {
  const [view, setView] = useState('active')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selection, setSelection] = useState(null)
  const [pending, setPending] = useState(false)
  const [reloading, setReloading] = useState(true)
  const [revision, setRevision] = useState(0)
  const [clock, setClock] = useState(Date.now)
  const validation = useFormValidation({ code: {
    required: selection?.key === 'start' ? 'Enter the customer’s start code.' : 'Enter the customer’s completion code.',
    invalid: 'Enter all six digits of the code.',
  } })
  const codeField = useRef(null)
  const confirmButton = useRef(null)
  const activeRequest = useRef(false)
  const selectionId = selection?.id
  const selectedJob = result?.jobs.find((job) => job.id === selectionId && jobAction(job, clock)?.key === selection?.key)
  const selectionKey = selectedJob && selection?.key
  useEffect(() => { if (selectionKey) (codeField.current || confirmButton.current)?.focus() }, [selectionId, selectionKey])

  useEffect(() => {
    const nextExpiry = Math.min(...(result?.jobs ?? []).map((job) => Date.parse(job.completionCodeExpiresAt)).filter((expiry) => expiry > clock))
    if (!Number.isFinite(nextExpiry)) return
    const timer = window.setTimeout(() => setClock(Date.now()), Math.max(0, nextExpiry - Date.now()))
    return () => window.clearTimeout(timer)
  }, [result, clock])

  useEffect(() => {
    const request = new AbortController()
    listJobs(view, page, request.signal).then((data) => {
      if (!request.signal.aborted) {
        const lastPage = Math.max(1, Math.ceil(data.total / data.pageSize))
        if (page > lastPage) {
          setPage(lastPage)
          return
        }
        setResult(data)
        setClock(Date.now())
        setReloading(false)
      }
    }).catch((error) => {
      if (!request.signal.aborted) {
        setError(error.message)
        setReloading(false)
      }
    })
    return () => request.abort()
  }, [listJobs, page, view, revision, refreshVersion])

  // Poll only while visible. Never interrupt code entry or an in-flight decision.
  useEffect(() => {
    if (view !== 'active' || pending || selection || reloading) return
    let controller
    async function sync() {
      if (document.hidden || controller || activeRequest.current) return
      controller = new AbortController()
      try {
        const data = await listJobs(view, page, controller.signal)
        if (controller.signal.aborted || activeRequest.current) return
        const last = Math.max(1, Math.ceil(data.total / data.pageSize))
        if (page > last) { setPage(last); return }
        const fresh = data.jobs.filter(job => ['assigned','available'].includes(job.status)
          && !result?.jobs.some(old => old.id === job.id))
        if (fresh.length) setNotice(fresh.length === 1 ? 'New booking: ' + fresh[0].service : fresh.length + ' new bookings')
        setResult(data)
        setClock(Date.now())
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message)
      } finally { controller = null }
    }
    const timer = window.setInterval(sync, 20000)
    document.addEventListener('visibilitychange', sync)
    return () => {
      controller?.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [view, page, pending, selection, reloading, listJobs, result])

  function navigate(nextView, nextPage) {
    setError('')
    setNotice('')
    setSelection(null)
    validation.reset()
    setResult(null)
    setReloading(true)
    setView(nextView)
    setPage(nextPage)
  }

  function refresh() {
    setError('')
    setReloading(true)
    setRevision((value) => value + 1)
  }

  async function confirm(job, action, code) {
    if (activeRequest.current) return
    activeRequest.current = true
    setPending(true)
    setError('')
    setNotice('')
    try {
      const { booking: updated, emailStatus } = await changeJob(job.id, action, code)
      setResult((previous) => previous && ({
        ...previous,
        jobs: updated.status === 'completed' ? previous.jobs.filter((item) => item.id !== job.id)
          : previous.jobs.map((item) => item.id === job.id ? updated : item),
      }))
      setSelection(null)
      validation.reset()
      setNotice(action === 'request-completion'
        ? emailStatus === 'submitted'
          ? 'Completion code available in My bookings. Email submitted.'
          : 'Completion code available in My bookings. Email could not be sent.'
        : `${job.bookingNumber} · ${bookingLabels[updated.status]}`)
      setReloading(true)
      setRevision((value) => value + 1)
    } catch (error) {
      setError(error.message)
      if (action === 'claim') setRevision(value => value + 1)
      codeField.current?.select()
    } finally {
      activeRequest.current = false
      setPending(false)
    }
  }

  const pages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1
  const active = view === 'active'

  return (
    <section className="provider-panel" aria-labelledby="jobs-heading">
      <header className="section-heading">
        <h2 id="jobs-heading">{active ? 'Active bookings' : 'Booking history'}</h2>
        <div className="job-toolbar">
          <div className="job-filters" role="group" aria-label="Job status filter">
            <button type="button" aria-pressed={active} disabled={pending} onClick={() => { if (!active) navigate('active', 1) }}>Active</button>
            <button type="button" aria-pressed={!active} disabled={pending} onClick={() => { if (active) navigate('history', 1) }}>History</button>
          </div>
          <button type="button" className="provider-icon-button" title="Refresh jobs" aria-label="Refresh jobs" disabled={pending || reloading} onClick={refresh}><RefreshCw size={17} aria-hidden="true" /></button>
        </div>
      </header>
      {error && !selectedJob && <div className="job-feedback"><p className="error" role="alert">{error}</p>
        <button disabled={reloading} onClick={refresh}>Try again</button>
      </div>}
      {notice && <p className="notice job-notice" role="status">{notice}</p>}
      {!result && reloading && <RowsSkeleton label="Loading jobs" icon/>}
      {result?.jobs.length === 0 && !reloading && <p className="provider-empty job-empty"><ClipboardList size={20} aria-hidden="true" />{active ? 'No active jobs.' : 'No past jobs.'}</p>}
      {result?.jobs.length > 0 && (
        <table className="document-table job-work-table" aria-labelledby="jobs-heading">
          <thead><tr><th scope="col">Booking</th><th scope="col" className="job-slot-column">Appointment</th><th scope="col">Status</th>{active && <th scope="col" className="job-next-column">Next action</th>}</tr></thead>
          <tbody>{result.jobs.map((job) => {
            const action = active ? jobAction(job, clock) : undefined
            const selected = selection?.id === job.id && selection?.key === action?.key
            const ActionIcon = action?.codeLabel ? KeyRound : ['accept','claim'].includes(action?.key) ? Check : ArrowRight
            return <Fragment key={job.id}>
              <tr data-selected={selected || undefined}>
                <th scope="row">{job.service || 'Service'}<small>{job.pinCode ? 'PIN ' + job.pinCode : job.bookingNumber}</small><small className="job-slot-compact">{formatSlot(job.slotDate)} · {job.slotTime}</small></th>
                <td className="job-slot-column"><div className="job-slot"><CalendarDays size={16} aria-hidden="true" /><div>{formatSlot(job.slotDate)}<small>{job.slotTime}</small></div></div></td>
                <td><span className="status" data-status={job.status}>{bookingLabels[job.status] || 'Unknown'}</span></td>
                {active && <td className="job-next-column">
                  {action && <button type="button" className="job-next-action" disabled={pending || reloading}
                    aria-label={`${action.label} ${job.bookingNumber}`} aria-expanded={action.prompt ? selected : undefined} onClick={() => {
                      if (action.prompt) {
                        setError('')
                        setNotice('')
                        validation.reset()
                        setSelection(selected ? null : { id: job.id, key: action.key })
                      } else confirm(job, action.key)
                    }}><ActionIcon size={15} aria-hidden="true" />{action.label}</button>}
                </td>}
              </tr>
              {selected && <tr className="job-action-row"><td colSpan={4}>
                <form {...validation.formProps} onSubmit={(event) => {
                  event.preventDefault()
                  if (pending || !validation.validate(event.currentTarget)) return
                  confirm(job, action.key, new FormData(event.currentTarget).get('code'))
                }}>
                  <p>{action.prompt}</p>
                  <div className="job-code-entry" data-code={Boolean(action.codeLabel)}>
                    {action.codeLabel && <>
                      <label htmlFor={`job-code-${job.id}`}>{action.codeLabel}</label>
                      <CodeSlots fieldRef={codeField} fieldId={`job-code-${job.id}`} ariaLabel={action.codeLabel} disabled={pending}
                        slotSize={31} gap={5} radius={6} slotColor="#eef1f8" accentColor="#274690" digitColor="#fff" inkColor="#142039"
                        fieldProps={validation.field('code')} onChange={()=>validation.reset()} />
                    </>}
                    <div className="job-code-actions">
                      <button ref={confirmButton} type="submit" className="primary" disabled={pending}>{pending ? 'Saving…' : action.label}</button>
                      <button type="button" className="quiet" disabled={pending} onClick={(event) => {
                        event.currentTarget.closest('tr').previousElementSibling?.querySelector('button')?.focus()
                        setSelection(null)
                        setError('')
                      }}>Cancel</button>
                    </div>
                    {action.codeLabel && validation.error('code')}
                  </div>
                  {error && <p className="error job-code-error" role="alert">{error}</p>}
                </form>
              </td></tr>}
            </Fragment>
          })}</tbody>
        </table>
      )}
      {result && pages > 1 && <footer className="section-heading job-pagination">
        <span className="muted">Page {page} of {pages}</span>
        <div className="actions">
          <button type="button" disabled={page <= 1 || pending || reloading} onClick={() => navigate(view, page - 1)}>Previous</button>
          <button type="button" disabled={page >= pages || pending || reloading} onClick={() => navigate(view, page + 1)}>Next</button>
        </div>
      </footer>}
    </section>
  )
}
