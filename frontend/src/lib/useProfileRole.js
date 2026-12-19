import { useAuth } from '@clerk/react'
import { useQuery } from '@tanstack/react-query'
import { customerRequest } from '../api/customerApi.js'

export function useProfileRole() {
  const { isSignedIn, sessionId, getToken } = useAuth()
  return useQuery({
    queryKey: ['profile-sync', sessionId],
    enabled: Boolean(isSignedIn && sessionId),
    staleTime: Infinity,
    retry: 3,
    queryFn: async ({ signal }) => {
      const { user } = await customerRequest(getToken, 'post', '/me/ensure', { signal })
      return user.role
    },
  }).data
}
