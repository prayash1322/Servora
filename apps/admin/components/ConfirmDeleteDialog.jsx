'use client'

import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { AdminButton } from './AdminButton'

const holdDuration = 2000

function HoldButton({ buttonRef, describedBy, disabled, onHold }) {
  const [holding, setHolding] = useState(false)
  const active = useRef(null)

  const cancel = useCallback(() => {
    if (!active.current) return
    clearTimeout(active.current.timer)
    active.current = null
    setHolding(false)
  }, [])

  useEffect(() => {
    if (!holding) return
    function cancelWhenHidden() {
      if (document.hidden) cancel()
    }
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', cancelWhenHidden)
    return () => {
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', cancelWhenHidden)
    }
  }, [cancel, holding])

  useEffect(() => () => clearTimeout(active.current?.timer), [])

  function begin(input) {
    if (disabled || active.current) return false
    const timer = setTimeout(() => {
      active.current = null
      setHolding(false)
      onHold()
    }, holdDuration)
    active.current = { input, timer }
    setHolding(true)
    return true
  }

  function endPointer(event) {
    if (active.current?.input === event.pointerId) cancel()
  }

  return (
    <button ref={buttonRef} type="button" className="ops-button ops-hold-button" aria-describedby={describedBy}
      disabled={disabled} data-holding={holding ? '' : undefined} style={{ '--hold-duration': `${holdDuration}ms` }}
      onPointerDown={(event) => {
        if (event.isPrimary && event.button === 0 && begin(event.pointerId)) {
          event.currentTarget.setPointerCapture(event.pointerId)
        }
      }}
      onPointerMove={(event) => {
        if (active.current?.input !== event.pointerId) return
        const { left, top, right, bottom } = event.currentTarget.getBoundingClientRect()
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) cancel()
      }}
      onPointerUp={endPointer} onPointerCancel={endPointer} onLostPointerCapture={endPointer}
      onKeyDown={(event) => {
        if (event.key !== ' ' && event.key !== 'Enter') return
        event.preventDefault()
        if (!event.repeat) begin(event.key)
      }}
      onKeyUp={(event) => {
        if (active.current?.input !== event.key) return
        event.preventDefault()
        cancel()
      }}
      onBlur={cancel} onContextMenu={(event) => event.preventDefault()}>
      <span className="ops-hold-fill" aria-hidden="true">
        <svg className="ops-hold-wave" viewBox="0 0 12 80" preserveAspectRatio="none" focusable="false">
          <path d="M0 0H5Q12 10 5 20T5 40T5 60T5 80H0Z" />
        </svg>
      </span>
      {disabled ? 'Deleting…' : 'Hold to delete'}
    </button>
  )
}

export function ConfirmDeleteDialog({ title, description, onConfirm, triggerLabel = 'Delete' }) {
  const dialog = useRef(null)
  const holdButton = useRef(null)
  const inFlight = useRef(false)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const titleId = useId()
  const descriptionId = useId()
  const hintId = useId()

  useEffect(() => {
    if (failed) holdButton.current?.focus()
  }, [failed])

  async function confirm() {
    if (inFlight.current || !dialog.current?.open) return
    inFlight.current = true
    setPending(true)
    setFailed(false)
    try {
      await onConfirm()
      dialog.current?.close()
    } catch {
      setFailed(true)
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return (
    <>
      <AdminButton className="ops-button ops-danger" onClick={() => {
        setFailed(false)
        setOpen(true)
        dialog.current.showModal()
      }}>{triggerLabel}</AdminButton>
      <dialog ref={dialog} className="ops-delete-dialog" aria-labelledby={titleId}
        aria-describedby={`${descriptionId} ${hintId}`} onClose={() => setOpen(false)}
        onCancel={(event) => { if (inFlight.current) event.preventDefault() }}>
        <h2 id={titleId}>{title}</h2>
        <p id={descriptionId}>{description}</p>
        <p id={hintId} className="ops-muted">Hold for 2 seconds. With a keyboard, hold Space or Enter.</p>
        {failed && <p className="ops-error" role="alert">Couldn’t complete the deletion. Try again.</p>}
        <div className="ops-actions">
          <button type="button" className="ops-button" disabled={pending} autoFocus onClick={() => dialog.current.close()}>Cancel</button>
          {open && <HoldButton buttonRef={holdButton} describedBy={hintId} disabled={pending} onHold={confirm} />}
        </div>
      </dialog>
    </>
  )
}
