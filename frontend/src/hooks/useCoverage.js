import { useQuery } from '@tanstack/react-query'
import { catalogApi } from '../api/catalogApi'

export function useCoverage(pinCode, items) {
  const valid = /^[1-9]\d{5}$/.test(pinCode)
  const { data, isError, refetch } = useQuery({
    queryKey: ['coverage', pinCode],
    queryFn: ({ signal }) => catalogApi.availability(pinCode, signal),
    enabled: valid,
    staleTime: 15000,
    retry: 1,
  })
  const missing = data ? items.filter(s => !(data.serviceIds?.includes(s.id) ?? data.categorySlugs.includes(s.categorySlug))) : []
  const available = Boolean(valid && data && !isError && !missing.length)
  const areas = data?.areas.slice(0, 3).join(', ')
  const message = !valid ? '' : isError ? 'Could not check coverage.'
    : !data ? 'Checking coverage…'
    : missing.length ? 'Unavailable at ' + pinCode + ' for ' + missing.map(s => s.title).join(', ')
    : 'Available at ' + pinCode + (areas ? ' · ' + areas : '')
  return { available, message, retry: isError ? refetch : null }
}
