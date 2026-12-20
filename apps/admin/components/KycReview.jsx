'use client'

import { RowsSkeleton } from '../../../packages/ui/Skeletons.jsx'

import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ExternalLink, FileText } from 'lucide-react'
import { useFormValidation } from '../../../packages/theme/useFormValidation'
import { adminApi, adminError, clearAdminSession } from '../lib/adminApi.js'
import { AdminButton } from './AdminButton'

const documentNames = {
  aadhaar: 'Aadhaar',
  pan: 'PAN',
  trade_certificate: 'Trade certificate',
  police_verification: 'Police verification',
}
const statusNames = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' }
const dateFormat = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })

const decisions = {
  approve: ['approval', 'Provider approved.'],
  reject: ['rejection', 'Provider rejected.'],
  suspend: ['suspension', 'Provider suspended.'],
  restore: ['restoration', 'Provider access restored.'],
}

function DecisionForm({ id, action, onCancel, onConfirm, pending, error }) {
  const [reason, setReason] = useState('')
  const validation = useFormValidation({ reason: {
    required: 'Enter a reason for ' + decisions[action][0] + '.',
    invalid: 'Keep the reason to 500 characters or fewer.',
  } })
  const field = useRef(null)
  useEffect(() => { field.current?.focus() }, [])

  return (
    <form className="ops-form ops-kyc-decision" {...validation.formProps} onSubmit={(event) => {
      event.preventDefault()
      if (!pending && validation.validate(event.currentTarget)) onConfirm(reason.trim())
    }} aria-busy={pending}>
      <label htmlFor={id}>Reason for {decisions[action][0]}</label>
      <textarea ref={field} id={id} name="reason" rows={3} value={reason} maxLength={500} required disabled={pending} {...validation.field('reason')} onChange={(event) => setReason(event.target.value)} />
      {validation.error('reason')}
      {error && <p className="ops-error" role="alert">{adminError(error)}</p>}
      <div className="ops-actions">
        <AdminButton type="submit" className={`ops-button ${['approve', 'restore'].includes(action) ? 'ops-primary' : 'ops-danger'}`} disabled={pending}>
          {pending ? 'Saving…' : 'Confirm ' + decisions[action][0]}
        </AdminButton>
        <AdminButton className="ops-button" disabled={pending} onClick={onCancel}>Cancel</AdminButton>
      </div>
    </form>
  )
}

export function KycReview({ provider, onProviderReviewed }) {
  const [editing, setEditing] = useState(null)
  const trigger = useRef(null)
  const notice = useRef(null)
  const [message, setMessage] = useState('')
  const client = useQueryClient()
  const key = ['admin-data', 'provider-documents', provider._id]
  const result = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => adminApi.documents(provider._id, signal),
    retry: false,
  })
  const unauthorized = result.error?.response?.status === 401
  useEffect(() => {
    if (unauthorized) clearAdminSession(client)
  }, [unauthorized, client])
  useEffect(() => {
    if (message) notice.current?.focus()
  }, [message])

  const mutation = useMutation({
    mutationFn: ({ documentId, decision, reason }) => documentId
      ? adminApi.reviewDocument(provider._id, documentId, decision, reason)
      : adminApi.reviewProvider(provider._id, decision, reason),
    async onSuccess(_data, { documentId, decision }) {
      if (!documentId) {
        await client.invalidateQueries({ queryKey: ['admin-data', 'providers'] })
        await client.invalidateQueries({ queryKey: ['admin-data', 'overview'] })
        onProviderReviewed(decisions[decision][1])
        return
      }
      await client.invalidateQueries({ queryKey: key })
      setEditing(null)
      setMessage(decision === 'approve' ? 'Document approved.' : 'Document rejected.')
    },
    onError(error) {
      if (error.response?.status === 401) clearAdminSession(client)
    },
  })

  function start(event, decision, documentId = null) {
    trigger.current = event.currentTarget
    mutation.reset()
    setMessage('')
    setEditing({ decision, documentId })
  }

  function cancel() {
    setEditing(null)
    mutation.reset()
    requestAnimationFrame(() => trigger.current?.focus())
  }

  function form() {
    return <DecisionForm key={`${editing.documentId}-${editing.decision}`} id={`kyc-reason-${provider._id}`} action={editing.decision} onCancel={cancel}
      onConfirm={(reason) => mutation.mutate({ ...editing, reason })} pending={mutation.isPending} error={mutation.error} />
  }

  if (unauthorized) return null
  const documents = result.data?.documents || []
  const current = documents.filter((document) => document.isCurrent)
  const canApprove = current.length > 0 && current.every((document) => document.verificationStatus === 'approved')
  const canReviewProvider = provider.verificationStatus === 'pending' && result.isSuccess

  return (
    <section className="ops-kyc" aria-label="KYC documents" aria-busy={result.isFetching}>
      <h3>KYC documents</h3>
      {message && <p ref={notice} className="ops-notice" role="status" tabIndex={-1}>{message}</p>}
      {result.isPending && <RowsSkeleton label="Loading documents" icon/>}
      {result.isError && <div className="ops-actions">
        <p className="ops-error" role="alert">{adminError(result.error)}</p>
        <AdminButton className="ops-button" onClick={() => result.refetch()}>Try again</AdminButton>
      </div>}
      {result.isSuccess && !documents.length && <p className="ops-muted">No documents submitted.</p>}
      {documents.length > 0 && <ul className="ops-kyc-list">
        {documents.map((document) => (
          <li key={document.id}>
            <div className="ops-kyc-row">
              <div className="ops-kyc-file">
                <FileText size={18} aria-hidden="true" />
                <div>
                  <strong>{documentNames[document.documentType] ?? document.documentType}</strong>
                  <div className="ops-kyc-meta">
                    <span className={`ops-kyc-status ops-kyc-${document.verificationStatus}`}>{statusNames[document.verificationStatus]}</span>
                    {document.createdAt && <span>{dateFormat.format(new Date(document.createdAt))}</span>}
                    {!document.isCurrent && <span>Older upload</span>}
                  </div>
                </div>
              </div>
              <div className="ops-actions">
                <a className="ops-kyc-open" href={adminApi.documentUrl(provider._id, document.id)} target="_blank" rel="noopener noreferrer">
                  Open file <ExternalLink size={14} aria-hidden="true" /><span className="sr-only"> in a new tab</span>
                </a>
                {document.isCurrent && document.verificationStatus === 'pending' && (
                  <>
                    <AdminButton className="ops-button" disabled={Boolean(editing)} onClick={(event) => start(event, 'approve', document.id)}>Approve</AdminButton>
                    <AdminButton className="ops-button" disabled={Boolean(editing)} onClick={(event) => start(event, 'reject', document.id)}>Reject</AdminButton>
                  </>
                )}
              </div>
            </div>
            {document.reviewReason && <p className="ops-kyc-reason">{document.reviewReason}</p>}
            {editing?.documentId === document.id && form()}
          </li>
        ))}
      </ul>}
      {['approved', 'suspended'].includes(provider.verificationStatus) && <div className="ops-kyc-provider">
        <h3>Provider access</h3>
        {provider.suspensionReason && <p>Suspension reason: {provider.suspensionReason}</p>}
        {provider.verificationStatus === 'approved'
          ? <AdminButton className="ops-button ops-danger" disabled={Boolean(editing)} onClick={event => start(event, 'suspend')}>Suspend provider</AdminButton>
          : <AdminButton className="ops-button" disabled={Boolean(editing)} onClick={event => start(event, 'restore')}>Restore access</AdminButton>}
        {editing && !editing.documentId && <>
          <p>{editing.decision === 'suspend' ? 'This blocks all job actions, including active visits. Reassign unstarted jobs. The provider will see your reason.' : 'The provider will stay offline until they enable availability.'}</p>
          {form()}
        </>}
      </div>}
      {canReviewProvider && (
        <div className="ops-kyc-provider">
          <h3>Provider decision</h3>
          {!canApprove && <p className="ops-muted">Approve the latest documents before approving the provider.</p>}
          <div className="ops-actions">
            <AdminButton className="ops-button ops-primary" disabled={!canApprove || Boolean(editing)} onClick={(event) => start(event, 'approve')}>Approve provider</AdminButton>
            <AdminButton className="ops-button" disabled={Boolean(editing)} onClick={(event) => start(event, 'reject')}>Reject provider</AdminButton>
          </div>
          {editing && !editing.documentId && form()}
        </div>
      )}
      {provider.reviewReason && !provider.rejectionReason && <p className="ops-kyc-reason"><strong>Approval reason:</strong> {provider.reviewReason}</p>}
    </section>
  )
}
