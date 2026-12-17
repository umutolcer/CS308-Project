import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import CategoriesPage from '../../src/pages/CategoriesPage';

vi.mock('../../src/api/categories', () => ({
  getCategories: vi.fn(),
}));

const { getCategories } = await import('../../src/api/categories');

const categories = [
  { _id: 'c1', name: 'Laptops' },
  { _id: 'c2', name: 'Phones' },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe('CategoriesPage', () => {
  test('shows a loading message while categories load', () => {
    getCategories.mockReturnValue(new Promise(() => {}));
    render(<CategoriesPage />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading categories');
  });

  test('lists every category name', async () => {
    getCategories.mockResolvedValue(categories);
    render(<CategoriesPage />);

    const table = await screen.findByRole('table');
    expect(within(table).getByRole('cell', { name: 'Laptops' })).toBeInTheDocument();
    expect(within(table).getByRole('cell', { name: 'Phones' })).toBeInTheDocument();
  });

  test('shows a message when there are no categories', async () => {
    getCategories.mockResolvedValue([]);
    render(<CategoriesPage />);

    expect(await screen.findByText('There are no categories yet.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('shows an error and loads again on Try again', async () => {
    const user = userEvent.setup();
    getCategories.mockRejectedValueOnce(new Error('Could not reach the server'));
    getCategories.mockResolvedValueOnce(categories);
    render(<CategoriesPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load categories: Could not reach the server');

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(getCategories).toHaveBeenCalledTimes(2);
  });
});