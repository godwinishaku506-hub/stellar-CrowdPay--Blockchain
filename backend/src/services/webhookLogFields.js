/** Structured log context fields for webhook delivery (#521). */
function deliveryContext(deliveryId, extra = {}) {
  return { component: 'webhook-dispatcher', deliveryId, ...extra };
}
module.exports = { deliveryContext };
