'use client'

export function AdminButton({ children, icon: Icon, className = '', type = 'button', ...props }) {
  return (
    <button {...props} type={type} className={`ops-action ${className}`}>
      {Icon && <Icon size={15} aria-hidden="true" />}
      {children}
    </button>
  )
}
