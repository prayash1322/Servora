// Only unpaid jobs share a payment action. Once paid each job has its own
// provider, progress, OTP and rating, even if appointments are simultaneous.
export function bookingGroups(rows = []) {
  const groups = new Map()
  for (const row of rows) {
    const pending = row.status === 'pending_payment' && row.paymentStatus === 'unpaid'
    const key = pending && row.checkoutId ? 'checkout:'+row.checkoutId : 'job:'+row._id
    if (!groups.has(key)) groups.set(key,{key,booking:row,lines:[]})
    const group = groups.get(key)
    if (row._id === row.checkoutId) group.booking = row
    group.lines.push(row)
  }
  return [...groups.values()].map(group => {
    group.lines.sort((a,b)=>a.slotDate.localeCompare(b.slotDate) || a.slotTime.localeCompare(b.slotTime))
    return group
  })
}
