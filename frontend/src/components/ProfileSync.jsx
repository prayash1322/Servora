import { useAuth } from '@clerk/react'
import { useQuery } from '@tanstack/react-query'
import { customerRequest } from '../api/customerApi.js'

export default function ProfileSync() {
  const { isSignedIn, sessionId, getToken } = useAuth()
  useQuery({
    queryKey: ['profile-sync', sessionId],
    enabled: Boolean(isSignedIn && sessionId),
    staleTime: Infinity,
    retry: 3,
    queryFn: async ({ signal }) => {
      await customerRequest(getToken, 'post', '/me/ensure', { signal })
      return true
    },
  })
  return null
}
