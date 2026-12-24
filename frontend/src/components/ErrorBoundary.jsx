import React from 'react';
import * as Sentry from '@sentry/react';

/**
 * App-wide error boundary (#572).
 *
 * The fallback offers three ways out:
 * - "Try again" re-renders the failed tree without reloading the page;
 * - "Reload page" does a full reload;
 * - "Report problem" opens Sentry's feedback dialog for this error when
 *   Sentry is configured, or otherwise copies an error reference to share
 *   with support.
 *
 * Pass `resetKey` (for example the current path) so navigating away from a
 * broken page clears the error automatically.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, eventId: null, reference: null, reported: false };
    this.handleRetry = this.handleRetry.bind(this);
    this.handleReport = this.handleReport.bind(this);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Uncaught error:', error, info && info.componentStack);
    let eventId = null;
    try {
      eventId =
        Sentry.captureException(error, {
          extra: { componentStack: info && info.componentStack },
        }) || null;
    } catch {
      eventId = null;
    }
    const reference = eventId || `local-${Date.now().toString(36)}`;
    this.setState({ eventId, reference });
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.handleRetry();
    }
  }

  handleRetry() {
    this.setState({ hasError: false, eventId: null, reference: null, reported: false });
    if (typeof this.props.onReset === 'function') this.props.onReset();
  }

  handleReport() {
    const { eventId, reference } = this.state;
    if (eventId && Sentry.getClient && Sentry.getClient()) {
      Sentry.showReportDialog({ eventId });
    } else if (reference && navigator.clipboard) {
      navigator.clipboard.writeText(reference).catch(() => {});
    }
    this.setState({ reported: true });
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    const { reference, reported } = this.state;
    return (
      <main style={styles.wrapper} role="alert" aria-live="assertive">
        <div style={styles.card}>
          <div style={styles.icon} aria-hidden="true">
            !
          </div>
          <h1 style={styles.heading}>Something went wrong</h1>
          <p style={styles.sub}>
            An unexpected error occurred while showing this page. Your funds and data are safe.
          </p>
          <div style={styles.actions}>
            <button type="button" className="btn-primary" onClick={this.handleRetry}>
              Try again
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
            <button type="button" className="btn-secondary" onClick={this.handleReport}>
              Report problem
            </button>
          </div>
          {reported && (
            <p style={styles.note} role="status">
              Thanks. Please mention this reference if you contact support.
            </p>
          )}
          {reference && (
            <p style={styles.reference}>
              Error reference: <code>{reference}</code>
            </p>
          )}
          <a href="/" style={styles.home}>
            Go to the home page
          </a>
        </div>
      </main>
    );
  }
}

const styles = {
  wrapper: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '60vh',
    padding: '2rem 1.25rem',
  },
  card: {
    maxWidth: '460px',
    width: '100%',
    textAlign: 'center',
    padding: '2rem 1.5rem',
    borderRadius: '12px',
    border: '1px solid var(--color-border, rgba(127,127,127,0.25))',
    background: 'var(--color-surface, transparent)',
  },
  icon: {
    width: '48px',
    height: '48px',
    margin: '0 auto 1rem',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '1.5rem',
    color: 'var(--color-danger, #d64545)',
    border: '2px solid currentColor',
  },
  heading: {
    fontSize: '1.4rem',
    fontWeight: 700,
    color: 'var(--color-text-primary)',
    marginBottom: '0.75rem',
  },
  sub: {
    color: 'var(--color-text-hint)',
    fontSize: '0.95rem',
    lineHeight: 1.55,
    marginBottom: '1.5rem',
  },
  actions: { display: 'flex', gap: '0.5rem', justifyContent: 'center', flexWrap: 'wrap' },
  note: { marginTop: '1rem', fontSize: '0.9rem', color: 'var(--color-text-hint)' },
  reference: { marginTop: '0.75rem', fontSize: '0.8rem', color: 'var(--color-text-hint)' },
  home: { display: 'inline-block', marginTop: '1.25rem', fontSize: '0.9rem' },
};
