/** Explicit provisioning state machine (#516). */
const STATES = ['pending', 'verified', 'failed'];
const TRANSITIONS = {
  pending: ['verified', 'failed'],
  failed: ['pending'],
  verified: [],
};
class InvalidProvisioningTransition extends Error {}

function transitionProvisioningState(current, next) {
  if (!STATES.includes(current) || !STATES.includes(next)) throw new InvalidProvisioningTransition('unknown state');
  if (!TRANSITIONS[current].includes(next)) {
    throw new InvalidProvisioningTransition(`cannot transition ${current} -> ${next}`);
  }
  return next;
}

function adminVisibility(row) {
  return { status: row.soroban_status, contractIds: row.contract_ids ?? null, canRetry: row.soroban_status === 'failed' };
}

module.exports = { STATES, TRANSITIONS, InvalidProvisioningTransition, transitionProvisioningState, adminVisibility };
