const crypto = require("node:crypto"); const Razorpay = require("razorpay");
function safeEqualHex(expected, received) { if (typeof received !== "string" || !/^[0-9a-f]+$/i.test(received) || expected.length !== received.length) return false; return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(received, "hex")); }
function createRazorpayService(env) {
  const client = new Razorpay({ key_id: env.RAZORPAY_KEY_ID, key_secret: env.RAZORPAY_KEY_SECRET });
  return {
    createOrder: (options) => client.orders.create(options),
    fetchPayment: (id) => client.payments.fetch(id),
    fetchOrderPayments: (id) => client.orders.fetchPayments(id),
    verifySignature: ({ orderId, paymentId, signature }) => safeEqualHex(crypto.createHmac("sha256", env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex"), signature),
    verifyWebhook: (rawBody, signature) => safeEqualHex(crypto.createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET).update(rawBody).digest("hex"), signature),
  };
}
module.exports = { createRazorpayService };
