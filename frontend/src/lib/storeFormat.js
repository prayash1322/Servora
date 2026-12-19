const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0,
})

export const formatPrice = (value) => Number.isFinite(value) ? currency.format(value) : null
