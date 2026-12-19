const jobFields = "bookingNumber serviceSnapshot.title slotDate slotTime status";
const activeJobStatuses = ["assigned", "on_the_way", "in_progress", "awaiting_completion_otp", "quote_pending"];

function providerJob({ _id, bookingNumber, serviceSnapshot, slotDate, slotTime, status, completionOtpExpiresAt }) {
  return {
    id: _id, bookingNumber, service: serviceSnapshot?.title ?? null, slotDate, slotTime, status,
    ...(status === "awaiting_completion_otp" && completionOtpExpiresAt ? { completionCodeExpiresAt: completionOtpExpiresAt } : {}),
  };
}

module.exports = { providerJob, jobFields, activeJobStatuses };
