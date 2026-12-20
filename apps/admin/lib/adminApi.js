import axios from 'axios'

const http = axios.create({ baseURL: '/api/ops', timeout: 12000 })

export const sessionKey = ['admin-session']

export function clearAdminSession(client) {
  client.setQueryData(sessionKey, null)
  client.removeQueries({ queryKey: ['admin-data'] })
}

const data = (request) => request.then((response) => response.data)

export const adminApi = {
  async session(signal) {
    try {
      return (await data(http.get('/admin/auth/me', { signal, timeout: 65_000 }))).admin
    } catch (error) {
      if (error.response?.status === 401) return null
      throw error
    }
  },
  login: (credentials) => data(http.post('/admin/auth/login', credentials)),
  logout: () => http.post('/admin/auth/logout'),
  overview: (signal) => data(http.get('/admin/overview', { signal })),
  assignBooking: (id, providerId, previousProviderId) => data(http.patch(`/admin/bookings/${id}/assign`, { providerId, previousProviderId })),
  providers: (status, signal) => data(http.get('/admin/providers', { params: { status }, signal })),
  documents: (id, signal) => data(http.get(`/admin/providers/${id}/documents`, { signal })),
  documentUrl: (id, documentId) => `/api/ops/admin/providers/${id}/documents/${documentId}/content`,
  reviewDocument: (id, documentId, decision, reason) => data(http.patch(`/admin/providers/${id}/documents/${documentId}`, { decision, reason })),
  reviewProvider: (id, decision, reason) => data(http.patch(`/admin/providers/${id}/${decision}`, { reason })),
  categories: (signal) => data(http.get('/categories', { signal })),
  services: (signal) => data(http.get('/admin/catalog/services', { signal })),
  setAvailability: ({id, isActive}) => data(http.patch('/admin/catalog/services/' + encodeURIComponent(id) + '/status', { isActive })),
  setPricing: ({id, basePrice, inspectionFee}) => data(http.patch('/admin/catalog/services/' + encodeURIComponent(id) + '/pricing', { basePrice, inspectionFee })),
  offers: () => data(http.get('/admin/catalog/offers')),
  addOffer: input => data(http.post('/admin/catalog/offers',input)),
  enableOffer: input => data(http.post('/admin/catalog/offers/status',input)),
  createCategory: (category) => data(http.post('/admin/catalog/categories', category)),
  createService: (service) => data(http.post('/admin/catalog/services', service, { timeout: 35_000 })),
}

export function adminError(error) {
  if (error.response?.status === 401) return 'Your admin session expired. Sign in again.'
  if (error.response?.status === 429) return 'Too many requests. Wait a few minutes and try again.'
  if (error.response?.data?.error?.code === 11000) return 'This slug is already in use. Choose another.'
  if (!error.response) return 'Could not connect to Servora. Check that the API is running and try again.'
  if (error.response.status >= 500) return 'Servora could not complete the request. Try again shortly.'
  return error.response.data?.error?.message || 'The request could not be completed.'
}

export function adminSignInError(error) {
  const response = error.response
  const code = response?.data?.error?.code
  if (response?.status === 401) return 'Sign-in details didn’t match. Check your email and password, then enter a fresh authenticator code.'
  if (response?.status === 429) return 'Too many sign-in attempts. Wait up to 15 minutes before trying again.'
  if (code === 'ORIGIN_FORBIDDEN') return 'Open Servora at its configured admin address, then try again.'
  if (code === 'API_NOT_CONFIGURED') return 'The admin app is missing its API address.'
  if (code === 'API_UNAVAILABLE') return 'The admin app couldn’t reach the Servora API. Check that the backend is running and try again.'
  if (code === 'ADMIN_LOGIN_INVALID') return response.data.error.message
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return 'Sign-in timed out. Try again.'
  if (!response) return 'Couldn’t connect. Check your connection and try again.'
  return 'Servora couldn’t sign you in right now. Try again shortly.'
}
