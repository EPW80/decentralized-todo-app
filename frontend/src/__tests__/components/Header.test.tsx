import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import Header from '../../components/Header';
import { ThemeProvider } from '../../contexts/ThemeContext';

// Mock WalletConnect and ThemeToggle
vi.mock('../../components/WalletConnect', () => ({
  default: () => <div data-testid="wallet-connect">WalletConnect</div>,
}));

vi.mock('../../components/ThemeToggle', () => ({
  default: () => <button data-testid="theme-toggle">Theme Toggle</button>,
}));

const renderHeader = (route = '/') => {
  window.history.pushState({}, 'Test page', route);

  return render(
    <BrowserRouter>
      <ThemeProvider>
        <Header />
      </ThemeProvider>
    </BrowserRouter>
  );
};

describe('Header Component', () => {
  it('renders the logo and title', () => {
    renderHeader();

    expect(screen.getByText('Decentralized Todo')).toBeInTheDocument();
    expect(screen.getByText('Powered by Blockchain')).toBeInTheDocument();
  });

  it('renders navigation links', () => {
    renderHeader();

    expect(screen.getByText('Tasks')).toBeInTheDocument();
    expect(screen.getByText('Analytics')).toBeInTheDocument();
    expect(screen.getByText('About')).toBeInTheDocument();
  });

  it('renders WalletConnect and ThemeToggle components', () => {
    renderHeader();

    expect(screen.getByTestId('wallet-connect')).toBeInTheDocument();
    expect(screen.getByTestId('theme-toggle')).toBeInTheDocument();
  });

  it('highlights active navigation item based on route', () => {
    // Render with home route
    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <ThemeProvider>
          <Header />
        </ThemeProvider>
      </MemoryRouter>
    );

    const tasksLink = screen.getByText('Tasks').closest('a');
    expect(tasksLink).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Analytics').closest('a')).not.toHaveAttribute('aria-current');

    unmount();

    // Render with analytics route
    render(
      <MemoryRouter initialEntries={['/analytics']}>
        <ThemeProvider>
          <Header />
        </ThemeProvider>
      </MemoryRouter>
    );

    const analyticsLink = screen.getByText('Analytics').closest('a');
    expect(analyticsLink).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Tasks').closest('a')).not.toHaveAttribute('aria-current');
  });

  it('opens the mobile menu as a dialog and closes it on Escape', () => {
    renderHeader();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));

    const dialog = screen.getByRole('dialog', { name: 'Menu' });
    expect(within(dialog).getAllByRole('link')).toHaveLength(3);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes the mobile menu when a section is chosen', () => {
    renderHeader();
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByText('About'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.location.pathname).toBe('/about');
  });

  it('has proper accessibility attributes', () => {
    renderHeader();

    const navLinks = screen.getAllByRole('link');
    expect(navLinks.length).toBeGreaterThan(0);
    navLinks.forEach(link => {
      expect(link).toHaveAttribute('href');
    });
  });
});
