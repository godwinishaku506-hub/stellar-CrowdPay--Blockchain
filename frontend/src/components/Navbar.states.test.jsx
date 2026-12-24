import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Navbar from './Navbar';

vi.mock('../services/api', () => ({
  api: { getNotifications: vi.fn(() => Promise.resolve([])), markAllNotificationsRead: vi.fn() },
}));
vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));

import { useAuth } from '../context/AuthContext';

function renderNavbar(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Navbar />
    </MemoryRouter>
  );
}

describe('Navbar auth states and menu controls', () => {
  beforeEach(() => vi.clearAllMocks());

  it('logged-out: shows only public links', () => {
    useAuth.mockReturnValue({ user: null, logout: vi.fn() });
    renderNavbar();
    expect(screen.getByRole('link', { name: /log in/i })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: /sign up/i })).toHaveAttribute('href', '/register');
    expect(screen.queryByRole('link', { name: /dashboard/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /logout/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /notifications/i })).not.toBeInTheDocument();
  });

  it('logged-in: shows member links and hides auth links', () => {
    useAuth.mockReturnValue({ user: { name: 'Bola', role: 'creator' }, logout: vi.fn() });
    renderNavbar();
    expect(screen.getByRole('link', { name: /dashboard/i })).toHaveAttribute('href', '/dashboard');
    expect(screen.getByRole('link', { name: /settings/i })).toHaveAttribute('href', '/profile');
    expect(screen.queryByRole('link', { name: /log in/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /sign up/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();
  });

  it('shows the Admin link only for admins', () => {
    useAuth.mockReturnValue({ user: { name: 'Root', role: 'admin' }, logout: vi.fn() });
    renderNavbar();
    expect(screen.getByRole('link', { name: /^admin$/i })).toHaveAttribute('href', '/admin');
  });

  it('marks the current page with aria-current', () => {
    useAuth.mockReturnValue({ user: { name: 'Bola', role: 'creator' }, logout: vi.fn() });
    renderNavbar('/dashboard');
    expect(screen.getByRole('link', { name: /dashboard/i })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /settings/i })).not.toHaveAttribute('aria-current');
  });

  it('menu toggle (bell) opens, closes on outside click, and keeps focus handling', async () => {
    useAuth.mockReturnValue({ user: { name: 'Bola', role: 'creator' }, logout: vi.fn() });
    const user = userEvent.setup();
    renderNavbar();
    const bell = screen.getByRole('button', { name: /notifications/i });
    await user.click(bell);
    expect(bell).toHaveAttribute('aria-expanded', 'true');
    await user.click(bell);
    expect(bell).toHaveAttribute('aria-expanded', 'false');
    await user.click(bell);
    await user.click(document.body);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('links are reachable by keyboard Tab order', async () => {
    useAuth.mockReturnValue({ user: null, logout: vi.fn() });
    const user = userEvent.setup();
    renderNavbar();
    await user.tab();
    expect(screen.getByRole('link', { name: /home|crowdpay/i })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('combobox', { name: /select language/i })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('link', { name: /log in/i })).toHaveFocus();
  });
});
