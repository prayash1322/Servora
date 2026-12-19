const { Resend } = require("resend");
const { loadEnv } = require("../config/env");
const User = require("../models/User");

function createResendService(env) {
  const client = new Resend(env.RESEND_API_KEY);
  function send(to, subject, message) {
    return client.emails.send({ from: env.EMAIL_FROM, to, subject, ...message });
  }
  return {
    sendPaymentReceipt: ({ to, bookingNumber, amount }) => send(to, `Servora payment received · ${bookingNumber}`, {
      html: `<p>Your Servora payment for <strong>${bookingNumber}</strong> was received.</p><p>Total paid: ₹${amount}</p>`,
    }),
    sendBookingConfirmation: ({ to, bookingNumber }) => send(to, `Servora booking confirmed · ${bookingNumber}`, {
      text: `A provider has been assigned to your booking ${bookingNumber}. Open My bookings in Servora for the appointment details.`,
    }),
    sendCompletionCode: ({ to, bookingNumber, code }) => send(to, `Servora completion code · ${bookingNumber}`, {
      text: `Your completion code for ${bookingNumber} is ${code}. Share it with your provider after you have checked the finished work. This code expires in 30 minutes.`,
    }),
  };
}

async function sendBookingEmail(booking, method, details = {}) {
  try {
    const env = loadEnv(process.env);
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return "not_sent";
    const customer = await User.findById(booking.userId).select("email").lean();
    if (!customer?.email) return "not_sent";
    const result = await createResendService(env)[method]({ to: customer.email, bookingNumber: booking.bookingNumber, ...details });
    return result.data?.id && !result.error ? "submitted" : "failed";
  } catch {
    return "failed";
  }
}

module.exports = { createResendService, sendBookingEmail };
