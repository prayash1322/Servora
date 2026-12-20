import { apiBaseUrl } from './base.js'

// Keep the authenticated Axios client out of public catalog requests.
async function read(path, params = {}, signal) {
  const url = new URL(apiBaseUrl + path, location.origin)
  for (const [key, value] of Object.entries(params)) {
    if (value != null) url.searchParams.set(key, value)
  }
  const timeout = AbortSignal.timeout(60_000)
  const response = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout })
  if (!response.ok) throw Object.assign(new Error('Catalog request failed'), { status: response.status })
  return response.json()
}

export const catalogApi = {
  availability(pinCode, signal) {
    return read('/locations/availability', { pinCode }, signal)
  },
  async searchLocations(q, signal) {
    const data = await read('/locations/search', { q }, signal)
    if (!Array.isArray(data?.locations)) throw new Error('Area search unavailable')
    return data.locations
  },
  async listCategories() {
    return (await read('/categories')).categories
  },
  async listServices(params = {}) {
    return (await read('/services', params)).services
  },
  async getService(id) {
    try {
      return (await read('/services/' + encodeURIComponent(id))).service
    } catch (error) {
      if (error.status === 404) return null
      throw error
    }
  },
}
