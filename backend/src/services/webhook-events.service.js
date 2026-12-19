function claimWebhookEvent({ eventModel }) {
  return async (eventId, eventType) => {
    if (!eventId) return true;
    try { await eventModel.create({ eventId, eventType }); return true; } catch (error) { if (error?.code === 11000) return false; throw error; }
  };
}
module.exports = { claimWebhookEvent };
