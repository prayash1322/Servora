import axios from 'axios'
import { apiBaseUrl } from './base.js'

const api = axios.create({ baseURL: apiBaseUrl, timeout: 15_000 })

export async function customerRequest(getToken, method, url, { signal, data } = {}) {
  const token = await getToken()
  if (!token) throw new Error('Your session expired. Sign in again to continue.')
  const config = { method, url, data, signal, headers: { Authorization: `Bearer ${token}` } }
  try {
    return (await api.request(config)).data
  } catch (error) {
    if (error.response?.data?.error?.code !== 'PROFILE_REQUIRED') throw error
    await api.post('/me/ensure', {}, { signal, headers: config.headers })
    return (await api.request(config)).data
  }
}
