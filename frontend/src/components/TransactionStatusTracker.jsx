import React from 'react';
import { stellarExpertTxUrl } from '../config/stellar';

const STATUS_STEPS = [
  { key: 'pending', label: 'Pending' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'confirmed', label: 'Confirmed' },
];

const STATUS_LABELS = {
  pending: 'Transaction pending',
  submitted: 'Transaction submitted to Stellar',
  confirmed: 'Transaction confirmed on-chain',
  failed: 'Transaction failed',
};

export default function TransactionStatusTracker({
  status = 'pending',
  txHash = null,
  errorMessage = '',
}) {
  const normalized = STATUS_LABELS[status] ? status : 'pending';
  const activeIndex = STATUS_STEPS.findIndex((step) => step.key === normalized);
  const isFailed = normalized === 'failed';

  return (
    <section
      aria-label="Transaction status tracker"
      aria-live="polite"
      style={{
        border: '1px solid var(--color-border)',
        borderRadius: '8px',
        padding: '1rem',
        background: isFailed ? 'var(--color-error-bg)' : 'var(--color-bg)',
      }}
    >
      <p
        style={{
          fontWeight: 600,
          marginBottom: '0.75rem',
          color: isFailed ? 'var(--color-error-text)' : 'var(--color-text-primary)',
        }}
      >
        {STATUS_LABELS[normalized]}
      </p>

      {!isFailed && (
        <ol
          style={{
            display: 'flex',
            listStyle: 'none',
            gap: '1rem',
            padding: 0,
            margin: 0,
            fontSize: '0.875rem',
          }}
        >
          {STATUS_STEPS.map((step, index) => {
            const done = index <= activeIndex;
            return (
              <li
                key={step.key}
                aria-current={step.key === normalized ? 'step' : undefined}
                style={{
                  color: done ? 'var(--color-accent)' : 'var(--color-text-muted)',
                  fontWeight: done ? 600 : 400,
                }}
              >
                {done ? '●' : '○'} {step.label}
              </li>
            );
          })}
        </ol>
      )}

      {isFailed && errorMessage && (
        <p role="alert" style={{ color: 'var(--color-error-text)', fontSize: '0.875rem' }}>
          {errorMessage}
        </p>
      )}

      {txHash && (
        <p style={{ marginTop: '0.75rem', fontSize: '0.85rem' }}>
          <a
            href={stellarExpertTxUrl(txHash)}
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: 'var(--color-accent)', textDecoration: 'underline' }}
          >
            View on Stellar Expert
          </a>
        </p>
      )}
    </section>
  );
}
