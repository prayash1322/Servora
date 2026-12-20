import { createContext, useContext } from 'react'
import { useAuth } from '@clerk/react'
import { useQuery } from '@tanstack/react-query'
import { customerRequest } from '../api/customerApi.js'

export const AccessContext = createContext({ canBook: !import.meta.env.VITE_CLERK_PUBLISHABLE_KEY })
export const useAccess = () => useContext(AccessContext)

export function useProfileRole() {
  const { isLoaded, isSignedIn, sessionId, getToken } = useAuth()
  const query = useQuery({
    queryKey: ['profile-sync', sessionId],
    enabled: Boolean(isSignedIn && sessionId),
    staleTime: 30_000, refetchOnWindowFocus: true,
    retry: 3,
    queryFn: async ({ signal }) => {
      const { user } = await customerRequest(getToken, 'post', '/me/ensure', { signal })
      return user.role
    },
  })
  const role = isSignedIn ? query.data : undefined
  return {
    role,
    canBook: isLoaded && (!isSignedIn || role === 'customer'),
    checking: !isLoaded || (isSignedIn && query.isPending),
    failed: isSignedIn && query.isError && !role,
    retry: query.refetch,
  }
}
