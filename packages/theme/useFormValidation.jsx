'use client'

import { useId, useState } from 'react'
import { animateInvalidField } from './animateInvalidField.js'

function messageFor(field, rules) {
  const { validity, required } = field
  const value = rules.preserveWhitespace ? field.value : field.value.trim()
  if (validity.badInput) return rules.invalid || 'Enter a number.'
  if (required && (validity.valueMissing || !value)) return rules.required
  if (!value) return ''
  if (!validity.valid) return rules.invalid || 'Check this value and try again.'
  return rules.check?.(value, field) || ''
}

export function useFormValidation(rules) {
  const id = useId()
  const [errors, setErrors] = useState({})
  const errorId = (name) => `${id}-${name}-error`

  function validate(form) {
    const invalid = Array.from(form.elements).flatMap((field) => {
      if (!field.willValidate || !Object.hasOwn(rules, field.name)) return []
      const message = messageFor(field, rules[field.name])
      return message ? [[field, message]] : []
    })
    setErrors(Object.fromEntries(invalid.map(([field, message]) => [field.name, message])))
    if (!invalid.length) return true

    requestAnimationFrame(() => {
      const first = invalid[0][0]
      if (first.isConnected) {
        first.focus({ preventScroll: true })
        const target = first.closest('[data-validation-target]') || first
        const message = document.getElementById(errorId(first.name))
        const top = target.getBoundingClientRect().top
        const bottom = message?.getBoundingClientRect().bottom ?? target.getBoundingClientRect().bottom
        if (top < 12 || bottom > window.innerHeight - 12) target.scrollIntoView({ block: 'center' })
      }
      for (const [field] of invalid) animateInvalidField(field)
    })
    return false
  }

  function onChange(event) {
    const field = event.target
    if (!errors[field.name] || !Object.hasOwn(rules, field.name)) return
    const message = messageFor(field, rules[field.name])
    setErrors((previous) => ({ ...previous, [field.name]: message }))
  }

  return {
    formProps: { noValidate: true, onChange },
    validate,
    reset: () => setErrors({}),
    clearError: name => setErrors(previous => previous[name] ? { ...previous, [name]: undefined } : previous),
    field: (name, hint) => ({
      'aria-invalid': errors[name] ? true : undefined,
      'aria-describedby': [errors[name] && errorId(name), hint].filter(Boolean).join(' ') || undefined,
      'data-validation-field': '',
    }),
    error: (name) => errors[name] && <span className="sv-field-error" id={errorId(name)}>{errors[name]}</span>,
  }
}
