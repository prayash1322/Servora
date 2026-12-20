'use client'

import { InlineSkeleton } from '../../../packages/ui/Skeletons.jsx'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useFormValidation } from '../../../packages/theme/useFormValidation'
import { adminApi, adminError } from '../lib/adminApi'

export function AssignBooking({ booking }) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState('')
  const validation = useFormValidation({ provider: { required: 'Choose a provider to assign this booking.' } })
  const client = useQueryClient()
  const providers = useQuery({
    queryKey: ['admin-data', 'providers', 'approved'],
    queryFn: ({ signal }) => adminApi.providers('approved', signal),
    retry: false,
    enabled: open,
  })
  const assign = useMutation({
    mutationFn: () => adminApi.assignBooking(booking.id, selected, booking.providerId ?? undefined),
  })
  const emailStatus = assign.data?.emailStatus
  if (assign.isSuccess) return <p className="ops-muted" role="status">{emailStatus === 'submitted'
    ? 'Assigned. Confirmation email submitted.' : 'Assigned. Confirmation email could not be sent.'}</p>
  if (!open) return <button type="button" className="ops-button" onClick={() => setOpen(true)}>{booking.providerId ? 'Reassign provider' : 'Assign provider'}</button>

  return <form className="ops-form" {...validation.formProps} onSubmit={(event) => {
    event.preventDefault()
    if (assign.isPending || providers.isPending || providers.isError || !validation.validate(event.currentTarget)) return
    assign.mutate(undefined, { onSuccess: () => client.invalidateQueries({ queryKey: ['admin-data', 'overview'] }) })
  }}>
    <label htmlFor={`provider-${booking.id}`}>Verified provider</label>
    {providers.isPending ? <InlineSkeleton label="Loading providers" height={40}/> : <select id={`provider-${booking.id}`} name="provider" value={selected} onChange={(event) => setSelected(event.target.value)} {...validation.field('provider')}
      required disabled={providers.isPending || assign.isPending}>
      <option value="">Choose a provider</option>
      {providers.data?.providers.filter((provider) => provider.isVerified && provider._id !== booking.providerId).map((provider) =>
        <option value={provider._id} key={provider._id}>{provider.tradeCategory} · {provider._id.slice(-6)}</option>)}
    </select>}
    {validation.error('provider')}
    {providers.isError && <p role="alert" className="ops-error">{adminError(providers.error)}</p>}
    {assign.isError && <p role="alert" className="ops-error">{adminError(assign.error)}</p>}
    <div className="ops-actions">
      <button className="ops-button ops-primary" type="submit" disabled={providers.isPending || providers.isError || assign.isPending}>Confirm assignment</button>
      <button className="ops-button" type="button" disabled={assign.isPending} onClick={() => { validation.reset(); setOpen(false) }}>Cancel</button>
    </div>
  </form>
}
