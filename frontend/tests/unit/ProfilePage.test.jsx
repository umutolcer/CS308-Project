import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import ProfilePage from '../../src/pages/ProfilePage';

const { authState } = vi.hoisted(() => ({ authState: { value: null } }));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

const customer = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  homeAddress: 'Tuzla, Istanbul',
  taxId: '1234567890',
  role: 'customer',
};

describe('ProfilePage', () => {
  test('shows name, email, home address and tax ID', () => {
    authState.value = { user: customer };
    render(<ProfilePage />);

    expect(screen.getByRole('heading', { name: 'My profile' })).toBeInTheDocument();
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
    expect(screen.getByText('Tuzla, Istanbul')).toBeInTheDocument();
    expect(screen.getByText('1234567890')).toBeInTheDocument();
  });

  test('labels every value', () => {
    authState.value = { user: customer };
    render(<ProfilePage />);

    ['Name', 'Email', 'Home address', 'Tax ID'].forEach((label) => {
      expect(screen.getByText(label)).toBeInTheDocument();
    });
  });

  test('shows "Not provided" for an account without a tax ID', () => {
    authState.value = { user: { ...customer, taxId: undefined } };
    render(<ProfilePage />);

    expect(screen.getByText('Not provided')).toBeInTheDocument();
  });

  test('has no edit controls', () => {
    authState.value = { user: customer };
    render(<ProfilePage />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  test('renders nothing without a user', () => {
    authState.value = { user: null };
    const { container } = render(<ProfilePage />);

    expect(container).toBeEmptyDOMElement();
  });
});