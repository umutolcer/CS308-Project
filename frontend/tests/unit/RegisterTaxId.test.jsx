import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import RegisterPage from '../../src/pages/RegisterPage';

vi.mock('../../src/api/auth', () => ({
  registerUser: vi.fn(),
}));

const { registerUser } = await import('../../src/api/auth');

beforeEach(() => {
  vi.clearAllMocks();
});

async function fillForm(user, container, taxId) {
  await user.type(screen.getByLabelText('Name'), 'Ada');
  await user.type(screen.getByLabelText('Email'), 'ada@example.com');
  await user.type(screen.getByLabelText('Home address'), 'Istanbul');
  if (taxId) await user.type(screen.getByLabelText('Tax ID'), taxId);
  await user.type(container.querySelector('input[name="password"]'), 'password123');
}

function renderPage() {
  return render(
    <MemoryRouter>
      <RegisterPage />
    </MemoryRouter>,
  );
}

describe('RegisterPage tax ID', () => {
  test('shows a Tax ID field', () => {
    renderPage();

    expect(screen.getByLabelText('Tax ID')).toBeInTheDocument();
  });

  test('requires a tax ID and does not call the server without one', async () => {
    const user = userEvent.setup();
    const { container } = renderPage();
    await fillForm(user, container, '');

    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Tax ID is required');
    expect(registerUser).not.toHaveBeenCalled();
  });

  test('rejects a tax ID with the wrong format', async () => {
    const user = userEvent.setup();
    const { container } = renderPage();
    await fillForm(user, container, '12345');

    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Tax ID must be 10 or 11 digits');
    expect(registerUser).not.toHaveBeenCalled();
  });

  test('sends the trimmed tax ID together with the other fields', async () => {
    const user = userEvent.setup();
    registerUser.mockResolvedValue({});
    const { container } = renderPage();
    await fillForm(user, container, ' 1234567890 ');

    await user.click(screen.getByRole('button', { name: 'Register' }));

    expect(registerUser).toHaveBeenCalledWith({
      name: 'Ada',
      email: 'ada@example.com',
      homeAddress: 'Istanbul',
      taxId: '1234567890',
      password: 'password123',
    });
  });
});