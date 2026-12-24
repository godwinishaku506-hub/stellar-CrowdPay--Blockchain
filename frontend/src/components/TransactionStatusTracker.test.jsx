import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import TransactionStatusTracker from './TransactionStatusTracker';

describe('TransactionStatusTracker', () => {
  it('renders pending, submitted, and confirmed steps with current step marked', () => {
    render(<TransactionStatusTracker status="submitted" />);
    expect(screen.getByText(/transaction submitted to stellar/i)).toBeInTheDocument();
    const submittedStep = screen.getByText(/submitted$/i).closest('li');
    expect(submittedStep).toHaveAttribute('aria-current', 'step');
  });

  it('shows failure alert and error message when failed', () => {
    render(<TransactionStatusTracker status="failed" errorMessage="Insufficient XLM" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Insufficient XLM');
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('renders Stellar Expert link when txHash is provided', () => {
    render(<TransactionStatusTracker status="confirmed" txHash="abc123" />);
    expect(screen.getByRole('link', { name: /view on stellar expert/i })).toHaveAttribute(
      'href',
      expect.stringContaining('/tx/abc123')
    );
  });
});
