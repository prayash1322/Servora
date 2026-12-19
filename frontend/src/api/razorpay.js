let checkoutScript

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  if (!checkoutScript) {
    checkoutScript = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      const failed = () => {
        clearTimeout(timeout)
        script.remove()
        reject(new Error('Couldn’t load Razorpay. Check your connection and try again.'))
      }
      const timeout = setTimeout(failed, 10_000)
      script.onerror = failed
      script.onload = () => {
        if (!window.Razorpay) return failed()
        clearTimeout(timeout)
        resolve(window.Razorpay)
      }
      document.head.append(script)
    }).catch((error) => {
      checkoutScript = null
      throw error
    })
  }
  return checkoutScript
}

export async function openTestCheckout(order, serviceName) {
  if (!order.keyId?.startsWith('rzp_test_')) throw new Error('Razorpay test checkout is unavailable.')
  const Razorpay = await loadCheckout()
  return new Promise((resolve) => {
    const checkout = new Razorpay({
      key: order.keyId,
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      name: 'Servora',
      description: serviceName,
      theme: { color: '#274690' },
      handler: resolve,
      modal: { ondismiss: () => resolve(null) },
    })
    checkout.open()
  })
}
