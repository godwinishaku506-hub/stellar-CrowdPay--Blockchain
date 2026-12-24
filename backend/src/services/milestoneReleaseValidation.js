/** Validates milestone release input against the shared request schema (#518). */
const { milestoneReleaseSchema } = require('../middleware/requestSchemas');

function validateMilestoneRelease(body) {
  const errors = [];
  for (const field of milestoneReleaseSchema.required) {
    if (body?.[field] === undefined || body?.[field] === '') errors.push(`${field} is required`);
  }
  if (body?.amount !== undefined && !new RegExp(milestoneReleaseSchema.properties.amount.pattern).test(body.amount)) {
    errors.push('amount is invalid');
  }
  if (body?.note && body.note.length > milestoneReleaseSchema.properties.note.maxLength) {
    errors.push('note is too long');
  }
  return { valid: errors.length === 0, errors };
}

module.exports = { validateMilestoneRelease };
