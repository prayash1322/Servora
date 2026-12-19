import { useQuery, useQueryClient } from '@tanstack/react-query'
import { catalogApi } from '../api/catalogApi.js'
const freshness = { staleTime: 0, refetchOnWindowFocus: true }
export const useCategories = () => useQuery({ ...freshness, queryKey: ['categories'], queryFn: catalogApi.listCategories })
export const useServices = (filters = {}) => useQuery({ ...freshness, queryKey: ['services', filters], queryFn: () => catalogApi.listServices(filters) })
export function useService(id) {
  const client = useQueryClient()
  return useQuery({ ...freshness, queryKey: ['service', id], queryFn: () => catalogApi.getService(id), enabled: Boolean(id),
    placeholderData: () => id ? client.getQueryData(['services', {}])?.find(s => s.slug === id || s.id === id) : undefined,
  })
}
