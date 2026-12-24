const { sendErrorResponse } = require('./errorHandler');

const UUID_PARAM_NAMES = ['id', 'campaignId', 'userId', 'updateId'];
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function registerUuidParamValidation(router) {
  for (const name of UUID_PARAM_NAMES) {
    router.param(name, (req, res, next, value) => {
      if (!UUID_PATTERN.test(value)) {
        const message = `${name} must be a valid UUID`;
        return sendErrorResponse(res, 400, message, { [name]: message }, 'VALIDATION_ERROR');
      }
      return next();
    });
  }
  return router;
}

module.exports = { registerUuidParamValidation };
