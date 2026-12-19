import { useEffect } from 'react'
import { animateInvalidField } from '../../../packages/theme/animateInvalidField.js'

function validationMessage(field) {
  const label = field.labels?.[0]?.textContent.trim() || field.getAttribute('aria-label')
  const empty = field.type === 'password' ? !field.value : !field.value.trim()
  if (field.validity.valueMissing || empty) return label ? `Enter your ${label.toLowerCase()}.` : 'Complete this field.'
  if (field.type === 'email' && field.validity.typeMismatch) return 'Enter a valid email address.'
  if (field.validity.tooShort && field.minLength > 0) return `Enter at least ${field.minLength} characters.`
  return `Check ${label?.toLowerCase() || 'this field'} and try again.`
}

export function useClerkValidation() {
  useEffect(() => {
    const errors = new Map()
    let sequence = 0
    let focusFrame = 0

    function clearError(field) {
      const entry = errors.get(field)
      if (!entry) return
      entry.message.remove()
      field.removeAttribute('data-sv-clerk-invalid')
      if (!entry.wasInvalid) field.removeAttribute('aria-invalid')
      const descriptions = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== entry.message.id)
      if (descriptions.length) field.setAttribute('aria-describedby', descriptions.join(' '))
      else field.removeAttribute('aria-describedby')
      errors.delete(field)
    }

    function handleInvalid(event) {
      const field = event.target
      if (!(field instanceof HTMLInputElement) || !field.closest('.cl-signIn-root, .cl-signUp-root')) return
      const container = field.closest('.cl-formField') || field.parentElement
      if (!container) return
      event.preventDefault()
      for (const input of errors.keys()) if (!input.isConnected) clearError(input)
      if (!errors.has(field)) {
        const message = document.createElement('span')
        message.id = `sv-clerk-error-${++sequence}`
        message.className = 'sv-field-error sv-clerk-field-error'
        message.setAttribute('role', 'alert')
        container.append(message)
        errors.set(field, { message, wasInvalid: field.getAttribute('aria-invalid') === 'true' })
        const descriptions = field.getAttribute('aria-describedby')
        field.setAttribute('aria-describedby', [descriptions, message.id].filter(Boolean).join(' '))
      }
      errors.get(field).message.textContent = validationMessage(field)
      field.setAttribute('data-sv-clerk-invalid', '')
      field.setAttribute('aria-invalid', 'true')
      animateInvalidField(field)
      if (!focusFrame) focusFrame = requestAnimationFrame(() => {
        focusFrame = 0
        if (field.isConnected) field.focus()
      })
    }

    function handleInput(event) {
      const entry = errors.get(event.target)
      if (!entry) return
      if (event.target.validity.valid) clearError(event.target)
      else entry.message.textContent = validationMessage(event.target)
    }

    document.addEventListener('invalid', handleInvalid, true)
    document.addEventListener('input', handleInput, true)
    return () => {
      document.removeEventListener('invalid', handleInvalid, true)
      document.removeEventListener('input', handleInput, true)
      cancelAnimationFrame(focusFrame)
      for (const field of errors.keys()) clearError(field)
    }
  }, [])
}
