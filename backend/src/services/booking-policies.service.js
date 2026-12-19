const customerCancellationFilter = { status: "pending_payment", paymentStatus: "unpaid", checkoutStartedAt: null };
function canCustomerCancel(booking) {
  return booking?.status === customerCancellationFilter.status && booking?.paymentStatus === customerCancellationFilter.paymentStatus && !booking?.checkoutStartedAt;
}
function canProviderSetAvailability(provider) { return provider?.verificationStatus === "approved" && provider?.isVerified === true; }
module.exports = { canCustomerCancel, customerCancellationFilter, canProviderSetAvailability };
