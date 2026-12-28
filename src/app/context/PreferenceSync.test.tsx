import { act, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { LanguageProvider } from './LanguageContext';
import { ThemeProvider } from './ThemeContext';
import { ThemeToggle } from '../components/ThemeToggle';

it('applies both preferences when cloud sync signals same-tab storage changes', () => {
  localStorage.setItem('theme', 'dark');
  localStorage.setItem('language', 'en');
  render(<LanguageProvider><ThemeProvider><ThemeToggle /></ThemeProvider></LanguageProvider>);
  expect(screen.getByRole('switch', { name: 'Dark mode' })).toHaveAttribute('aria-checked', 'true');

  act(() => {
    localStorage.setItem('theme', 'light');
    localStorage.setItem('language', 'ar');
    window.dispatchEvent(new Event('storage'));
  });
  expect(screen.getByRole('switch', { name: 'الوضع الداكن' })).toHaveAttribute('aria-checked', 'false');
});
