export function filterServices(services, category, query, sort) {
  const terms = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []
  const rows = services.filter(s => {
    if (category && s.categorySlug !== category) return false
    const words = [s.title, s.description, s.categorySlug].join(' ').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []
    return terms.every(term => words.some(word => word.startsWith(term)))
  })
  if (sort === 'low') rows.sort((a,b) => a.basePrice - b.basePrice)
  if (sort === 'high') rows.sort((a,b) => b.basePrice - a.basePrice)
  if (sort === 'duration') rows.sort((a,b) => a.estimatedMins - b.estimatedMins)
  return rows
}
