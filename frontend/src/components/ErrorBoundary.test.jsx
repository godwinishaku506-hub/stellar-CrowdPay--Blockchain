import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@sentry/react', () => ({
  captureException: vi.fn(() => 'evt123'),
  getClient: vi.fn(() => ({})),
  showReportDialog: vi.fn(),
}));

import * as Sentry from '@sentry/react';
import ErrorBoundary from './ErrorBoundary';

let shouldThrow = true;
function Flaky() {
  if (shouldThrow) throw new Error('boom');
  return <p>Recovered content</p>;
}

describe('ErrorBoundary (#572)', () => {
  beforeEach(() => {
    shouldThrow = true;
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('shows a styled fallback with retry, reload and report actions', () => {
    render(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Report problem' })).toBeTruthy();
    expect(screen.getByText('evt123')).toBeTruthy();
    expect(Sentry.captureException).toHaveBeenCalled();
  });

  it('"Try again" re-renders the children', () => {
    const onReset = vi.fn();
    render(
      <ErrorBoundary onReset={onReset}>
        <Flaky />
      </ErrorBoundary>
    );
    shouldThrow = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('Recovered content')).toBeTruthy();
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('"Report problem" opens the Sentry dialog for the captured event', () => {
    render(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Report problem' }));
    expect(Sentry.showReportDialog).toHaveBeenCalledWith({ eventId: 'evt123' });
    expect(screen.getByRole('status').textContent).toMatch(/reference/);
  });

  it('a new resetKey clears the error', () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/a">
        <Flaky />
      </ErrorBoundary>
    );
    shouldThrow = false;
    rerender(
      <ErrorBoundary resetKey="/b">
        <Flaky />
      </ErrorBoundary>
    );
    expect(screen.getByText('Recovered content')).toBeTruthy();
  });
});
