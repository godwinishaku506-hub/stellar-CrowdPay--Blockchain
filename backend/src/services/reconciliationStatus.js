/** Reconciliation status/metrics for operators (#527). */
function reconciliationMetrics(run, backlog) {
  return {
    lastRunAt: run?.finishedAt ?? null,
    checked: run?.checked ?? 0,
    updated: run?.updated ?? 0,
    failed: run?.failed ?? 0,
    backlogSize: backlog,
    healthy: (run?.failed ?? 0) === 0 && backlog <= 100,
  };
}

function adminSummary(run, backlog) {
  return { metrics: reconciliationMetrics(run, backlog), protected: true };
}
module.exports = { reconciliationMetrics, adminSummary };
