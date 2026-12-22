import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import type { SignIn } from '@clerk/clerk-react';
import { LoginScreen } from './LoginScreen';

const { clerk } = vi.hoisted(() => ({
  clerk: vi.fn((_props: ComponentProps<typeof SignIn>) => <div>Continue with Google</div>),
}));
vi.mock('@clerk/clerk-react', () => ({ SignIn: clerk }));

it('renders the sign-in journey with same-origin routing and accessible project links', () => {
  render(<LoginScreen />);
  expect(screen.getByRole('heading', { name: 'Make your next study session count.' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Sign in' })).toHaveTextContent('Continue with Google');
  expect(screen.getByRole('link', { name: 'Support the project' })).toHaveAttribute('href', '/support');
  expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
  expect(clerk.mock.lastCall?.[0]).toMatchObject({
    routing: 'virtual',
    appearance: { variables: { colorPrimary: '#2743ff' }, elements: { formButtonPrimary: 'min-h-11' } },
  });
});
