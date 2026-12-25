import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ThemeToggle from '../../components/ThemeToggle';
import { ThemeProvider } from '../../contexts/ThemeContext';

const renderThemeToggle = () => {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>
  );
};

describe('ThemeToggle Component', () => {
  it('renders toggle button', () => {
    renderThemeToggle();

    const button = screen.getByRole('button');
    expect(button).toBeInTheDocument();
  });

  it('has proper accessibility attributes', () => {
    renderThemeToggle();

    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-label');
    expect(button).toHaveAttribute('title');
  });

  it('toggles theme when clicked', () => {
    renderThemeToggle();

    const button = screen.getByRole('button');
    const initialLabel = button.getAttribute('aria-label');

    fireEvent.click(button);

    const newLabel = button.getAttribute('aria-label');
    expect(newLabel).not.toBe(initialLabel);
  });

  it('names the mode it switches to', () => {
    renderThemeToggle();

    const button = screen.getByRole('button');
    const before = button.querySelector('svg')?.innerHTML;
    expect(before).toBeTruthy();
    expect(button).toHaveAccessibleName('Switch to dark mode');

    fireEvent.click(button);

    expect(button).toHaveAccessibleName('Switch to light mode');
    expect(button.querySelector('svg')?.innerHTML).not.toBe(before);
    expect(document.documentElement).toHaveClass('dark');
  });
});
