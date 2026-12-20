const HttpError = require("../utils/http-error");
const times = new Map([
  ["10:00 am to 11:00 am", "10:00"], ["12:00 pm to 1:00 pm", "12:00"],
  ["3:00 pm to 4:00 pm", "15:00"], ["5:00 pm to 6:00 pm", "17:00"],
]);

function prepareCart(items, services, address, now = Date.now()) {
  const reserved = new Set();
  const seen = new Set();
  return items.map(({ serviceId, slotDate, slotTime, expectedBasePrice, expectedInspectionFee }) => {
    const service = services.find(s => s.id === serviceId || String(s._id) === serviceId);
    if (!service || !service.isActive) throw new HttpError(409, "SERVICE_UNAVAILABLE", "A service is no longer available.");
    if (seen.has(String(service._id))) throw new HttpError(400, "DUPLICATE_SERVICE", "Choose each service once.");
    seen.add(String(service._id));
    const visit = Date.parse(slotDate + "T" + times.get(slotTime) + ":00+05:30");
    if (!times.has(slotTime) || !(visit > now)) throw new HttpError(409, "SLOT_UNAVAILABLE", "Choose a future appointment.");
    const key = [address.pinCode, slotDate, slotTime].join("/");
    const slotKey = reserved.has(key) ? undefined : key;
    reserved.add(key);
    const { title, basePrice, inspectionFee, warrantyDays } = service;
    if ((expectedBasePrice !== undefined && expectedBasePrice !== basePrice) ||
        (expectedInspectionFee !== undefined && expectedInspectionFee !== inspectionFee)) {
      throw new HttpError(409, "PRICE_CHANGED", "Service pricing changed. Review the new price before paying.");
    }
    const totalAmount = Math.round((basePrice + inspectionFee) * 100) / 100;
    if (!Number.isSafeInteger(Math.round(totalAmount * 100)) || totalAmount <= 0) throw new HttpError(409, "PRICE_INVALID", "This service cannot be booked right now.");
    return { serviceId: service._id, slotKey, slotDate, slotTime, address,
      serviceSnapshot: { title, basePrice, inspectionFee, warrantyDays }, baseAmount: basePrice, inspectionFee, totalAmount };
  });
}

module.exports = { prepareCart, times };
