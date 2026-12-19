const configured = import.meta.env.VITE_PROVIDER_URL ||
  (import.meta.env.DEV ? location.protocol + '//' + location.hostname + ':3200' : '')
const url = URL.parse(configured)
export const providerOrigin = url && (url.protocol === 'https:' || (import.meta.env.DEV && url.protocol === 'http:'))
  ? url.origin : ''
