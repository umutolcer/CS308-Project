import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import CategoriesPage from '../../src/pages/CategoriesPage';

vi.mock('../../src/api/categories', () => ({
  getCategories: vi.fn(),
  createCategory: vi.fn(),
  deleteCategory: vi.fn(),
}));

const { getCategories, createCategory, deleteCategory } = await import('../../src/api/categories');

const categories = [
  { _id: 'c1', name: 'Laptops' },
  { _id: 'c2', name: 'Phones' },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe('CategoriesPage list', () => {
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

  test('shows a message and still the add form when there are no categories', async () => {
    getCategories.mockResolvedValue([]);
    render(<CategoriesPage />);

    expect(await screen.findByText('There are no categories yet.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getByLabelText('New category name')).toBeInTheDocument();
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

describe('CategoriesPage add form', () => {
  test('adds a trimmed name, shows it in sorted order and clears the field', async () => {
    const user = userEvent.setup();
    getCategories.mockResolvedValue(categories);
    createCategory.mockResolvedValue({ _id: 'c3', name: 'Tablets' });
    render(<CategoriesPage />);
    await screen.findByRole('table');

    const input = screen.getByLabelText('New category name');
    await user.type(input, '  Tablets ');
    await user.click(screen.getByRole('button', { name: 'Add category' }));

    expect(createCategory).toHaveBeenCalledWith('Tablets');
    expect(await screen.findByRole('cell', { name: 'Tablets' })).toBeInTheDocument();
    expect(input).toHaveValue('');
  });

  test('does not call the server for an empty name', async () => {
    const user = userEvent.setup();
    getCategories.mockResolvedValue(categories);
    render(<CategoriesPage />);
    await screen.findByRole('table');

    await user.type(screen.getByLabelText('New category name'), '   ');
    await user.click(screen.getByRole('button', { name: 'Add category' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Category name is required');
    expect(createCategory).not.toHaveBeenCalled();
  });

  test('shows the server message when adding fails', async () => {
    const user = userEvent.setup();
    getCategories.mockResolvedValue(categories);
    createCategory.mockRejectedValue(Object.assign(new Error('Category already exists'), { status: 409 }));
    render(<CategoriesPage />);
    await screen.findByRole('table');

    await user.type(screen.getByLabelText('New category name'), 'Laptops');
    await user.click(screen.getByRole('button', { name: 'Add category' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Category already exists');
    expect(screen.getAllByRole('cell', { name: 'Laptops' })).toHaveLength(1);
  });
});

describe('CategoriesPage remove', () => {
  test('asks for a confirmation before removing, and Cancel keeps the category', async () => {
    const user = userEvent.setup();
    getCategories.mockResolvedValue(categories);
    render(<CategoriesPage />);
    await screen.findByRole('table');

    await user.click(screen.getByRole('button', { name: 'Remove Laptops' }));

    expect(screen.getByText('Remove "Laptops"?')).toBeInTheDocument();
    expect(deleteCategory).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByText('Remove "Laptops"?')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Laptops' })).toBeInTheDocument();
  });

  test('removes the category after the confirmation', async () => {
    const user = userEvent.setup();
    getCategories.mockResolvedValue(categories);
    deleteCategory.mockResolvedValue(undefined);
    render(<CategoriesPage />);
    await screen.findByRole('table');

    await user.click(screen.getByRole('button', { name: 'Remove Laptops' }));
    await user.click(screen.getByRole('button', { name: 'Confirm removing Laptops' }));

    expect(deleteCategory).toHaveBeenCalledWith('c1');
    expect(await screen.findByRole('status')).toHaveTextContent('Category "Laptops" was removed.');
    expect(screen.queryByRole('cell', { name: 'Laptops' })).not.toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Phones' })).toBeInTheDocument();
  });

  test('shows the message and keeps the category when it still has products', async () => {
    const user = userEvent.setup();
    getCategories.mockResolvedValue(categories);
    deleteCategory.mockRejectedValue(Object.assign(new Error('Category still has products'), { status: 409 }));
    render(<CategoriesPage />);
    await screen.findByRole('table');

    await user.click(screen.getByRole('button', { name: 'Remove Laptops' }));
    await user.click(screen.getByRole('button', { name: 'Confirm removing Laptops' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Category still has products');
    expect(screen.getByRole('cell', { name: 'Laptops' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Laptops' })).toBeInTheDocument();
  });
});