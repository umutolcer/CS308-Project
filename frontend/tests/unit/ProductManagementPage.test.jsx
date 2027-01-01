import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import ProductManagementPage from '../../src/pages/ProductManagementPage';

vi.mock('../../src/api/products', () => ({
  getProducts: vi.fn(),
  createProduct: vi.fn(),
  updateProductStock: vi.fn(),
  deleteProduct: vi.fn(),
}));
vi.mock('../../src/api/categories', () => ({ getCategories: vi.fn() }));

const { getProducts, createProduct, updateProductStock, deleteProduct } = await import('../../src/api/products');
const { getCategories } = await import('../../src/api/categories');

const laptops = { _id: 'cat-1', name: 'Laptops' };
const tablets = { _id: 'cat-2', name: 'Tablets' };
const macbook = {
  _id: 'p-1', name: 'MacBook Air', model: 'M4', serialNumber: 'LAP-1', category: laptops, price: 44999, quantityInStock: 12,
};
const dell = {
  _id: 'p-2', name: 'Dell XPS 13', model: '9340', serialNumber: 'LAP-2', category: laptops, price: 52999, quantityInStock: 0,
};

async function renderPage() {
  render(<ProductManagementPage />);
  await screen.findByRole('table');
}

const rowOf = (name) => screen.getByRole('rowheader', { name: new RegExp(name) }).closest('tr');

async function fillForm(user) {
  await user.click(screen.getByRole('button', { name: 'Add a product' }));
  await user.type(screen.getByLabelText('Name'), 'Kindle');
  await user.type(screen.getByLabelText('Model'), 'Paperwhite');
  await user.type(screen.getByLabelText('Serial number'), 'TAB-1');
  await user.selectOptions(screen.getByLabelText('Category'), 'Tablets');
  await user.type(screen.getByLabelText('Description'), 'E-book reader');
  await user.type(screen.getByLabelText('Price (₺)'), '5999');
  await user.type(screen.getByLabelText('Stock'), '7');
  await user.selectOptions(screen.getByLabelText('Warranty'), 'Under warranty');
  await user.type(screen.getByLabelText('Distributor'), 'Amazon');
}

beforeEach(() => {
  vi.resetAllMocks();
  getProducts.mockResolvedValue([macbook, dell]);
  getCategories.mockResolvedValue([laptops, tablets]);
});

describe('ProductManagementPage: the table', () => {
  test('shows a loading message first', () => {
    getProducts.mockReturnValue(new Promise(() => {}));
    render(<ProductManagementPage />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading products');
  });

  test('shows every product with its details, sorted by name', async () => {
    await renderPage();

    expect(screen.getAllByRole('rowheader').map((cell) => cell.textContent)).toEqual(['Dell XPS 139340', 'MacBook AirM4']);
    const row = within(rowOf('MacBook Air'));
    expect(row.getByText('LAP-1')).toBeInTheDocument();
    expect(row.getByText('Laptops')).toBeInTheDocument();
    expect(row.getByText('₺44.999,00')).toBeInTheDocument();
    expect(row.getByLabelText('Stock of MacBook Air')).toHaveValue('12');
  });

  test('says so when there are no products', async () => {
    getProducts.mockResolvedValue([]);
    render(<ProductManagementPage />);

    expect(await screen.findByText('There are no products yet.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a product' })).toBeInTheDocument();
  });

  test('a failed load shows the reason, and "Try again" loads the table', async () => {
    getProducts.mockRejectedValueOnce(new Error('Could not reach the server'));
    render(<ProductManagementPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load products: Could not reach the server');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});

describe('ProductManagementPage: adding a product', () => {
  test('sends the product, adds its row with the category name and closes the form', async () => {
    const user = userEvent.setup();
    // The backend answers with the id of the category only
    createProduct.mockImplementation(async (body) => ({ ...body, _id: 'p-3' }));
    await renderPage();

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Add product' }));

    expect(await screen.findByText('"Kindle" was added.')).toBeInTheDocument();
    expect(createProduct).toHaveBeenCalledWith({
      name: 'Kindle', model: 'Paperwhite', serialNumber: 'TAB-1', category: 'cat-2', description: 'E-book reader',
      price: 5999, quantityInStock: 7, warrantyStatus: true, distributorInfo: 'Amazon',
    });
    expect(within(rowOf('Kindle')).getByText('Tablets')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Add a product' })).not.toBeInTheDocument();
  });

  test('an incomplete form is not sent; it shows the errors and goes to the first one', async () => {
    const user = userEvent.setup();
    await renderPage();

    await user.click(screen.getByRole('button', { name: 'Add a product' }));
    await user.type(screen.getByLabelText('Name'), 'Kindle');
    await user.click(screen.getByRole('button', { name: 'Add product' }));

    expect(createProduct).not.toHaveBeenCalled();
    expect(screen.getByText('Price is required')).toBeInTheDocument();
    expect(screen.getByLabelText('Model')).toHaveFocus();
    expect(screen.getByLabelText('Model')).toHaveAccessibleDescription('Model is required');
  });

  test("shows the backend's error and keeps what was typed", async () => {
    const user = userEvent.setup();
    createProduct.mockRejectedValue(new Error('Serial number already exists'));
    await renderPage();

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Add product' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not add the product: Serial number already exists');
    expect(screen.getByLabelText('Name')).toHaveValue('Kindle');
    expect(screen.getByRole('button', { name: 'Add product' })).toBeEnabled();
  });

  test('Cancel closes the form without sending anything', async () => {
    const user = userEvent.setup();
    await renderPage();

    await user.click(screen.getByRole('button', { name: 'Add a product' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByRole('button', { name: 'Add a product' })).toBeInTheDocument();
    expect(createProduct).not.toHaveBeenCalled();
  });
});

describe('ProductManagementPage: stock', () => {
  test('saves the new stock of one product', async () => {
    const user = userEvent.setup();
    updateProductStock.mockResolvedValue({ ...dell, quantityInStock: 5 });
    await renderPage();
    const field = screen.getByLabelText('Stock of Dell XPS 13');
    const save = screen.getByRole('button', { name: 'Save the stock of Dell XPS 13' });
    expect(save).toBeDisabled();

    await user.clear(field);
    await user.type(field, '5');
    await user.click(save);

    expect(await screen.findByText('The stock of "Dell XPS 13" is now 5.')).toBeInTheDocument();
    expect(updateProductStock).toHaveBeenCalledWith('p-2', 5);
    expect(field).toHaveValue('5');
    expect(save).toBeDisabled();
    expect(screen.getByLabelText('Stock of MacBook Air')).toHaveValue('12');
  });

  test.each(['-1', '2.5', 'ten'])('does not send the stock %s', async (value) => {
    const user = userEvent.setup();
    await renderPage();
    const field = screen.getByLabelText('Stock of MacBook Air');

    await user.clear(field);
    await user.type(field, `${value}{Enter}`);

    expect(screen.getByRole('alert')).toHaveTextContent('Stock must be a whole number, 0 or more');
    expect(updateProductStock).not.toHaveBeenCalled();
  });

  test("shows the backend's error next to the product and keeps the typed value", async () => {
    const user = userEvent.setup();
    updateProductStock.mockRejectedValue(new Error('Product not found'));
    await renderPage();
    const field = screen.getByLabelText('Stock of MacBook Air');

    await user.clear(field);
    await user.type(field, '3{Enter}');

    expect(await within(rowOf('MacBook Air')).findByRole('alert')).toHaveTextContent('Could not save: Product not found');
    expect(field).toHaveValue('3');
  });
});

describe('ProductManagementPage: removing a product', () => {
  test('asks first, then removes the row', async () => {
    const user = userEvent.setup();
    deleteProduct.mockResolvedValue();
    await renderPage();

    await user.click(screen.getByRole('button', { name: 'Remove Dell XPS 13' }));
    expect(deleteProduct).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm removing Dell XPS 13' }));

    expect(await screen.findByText('"Dell XPS 13" was removed.')).toBeInTheDocument();
    expect(deleteProduct).toHaveBeenCalledWith('p-2');
    expect(screen.queryByRole('rowheader', { name: /Dell/ })).not.toBeInTheDocument();
    expect(rowOf('MacBook Air')).toBeInTheDocument();
  });

  test('Cancel keeps the product', async () => {
    const user = userEvent.setup();
    await renderPage();

    await user.click(screen.getByRole('button', { name: 'Remove Dell XPS 13' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(deleteProduct).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Remove Dell XPS 13' })).toBeInTheDocument();
  });

  test("keeps the row and shows the backend's error when it fails", async () => {
    const user = userEvent.setup();
    deleteProduct.mockRejectedValue(new Error('Product not found'));
    await renderPage();

    await user.click(screen.getByRole('button', { name: 'Remove Dell XPS 13' }));
    await user.click(screen.getByRole('button', { name: 'Confirm removing Dell XPS 13' }));

    expect(await within(rowOf('Dell XPS 13')).findByRole('alert')).toHaveTextContent('Could not remove: Product not found');
  });
});
