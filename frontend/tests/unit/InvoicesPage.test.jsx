import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import InvoicesPage from '../../src/pages/InvoicesPage';

vi.mock('../../src/api/invoices', () => ({
  getInvoices: vi.fn(),
}));

const { getInvoices } = await import('../../src/api/invoices');

const invoices = [
  {
    orderId: 'o1',
    invoiceNumber: 'INV-O1',
    createdAt: '2026-11-25T10:00:00.000Z',
    customerName: 'Ada Lovelace',
    totalPrice: 89998,
  },
  {
    orderId: 'o2',
    invoiceNumber: 'INV-O2',
    createdAt: '2026-11-26T09:30:00.000Z',
    customerName: 'Grace Hopper',
    totalPrice: 499,
  },
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe('InvoicesPage', () => {
  test('shows a loading message while invoices load', () => {
    getInvoices.mockReturnValue(new Promise(() => {}));
    render(<InvoicesPage />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading invoices');
  });

  test('loads every invoice first and shows number, date, customer and total', async () => {
    getInvoices.mockResolvedValue(invoices);
    render(<InvoicesPage />);

    const table = await screen.findByRole('table');
    expect(getInvoices).toHaveBeenCalledWith({ from: '', to: '' });
    ['Invoice', 'Date', 'Customer', 'Total']
      .forEach((name) => expect(within(table).getByRole('columnheader', { name })).toBeInTheDocument());

    const row = within(within(table).getByRole('cell', { name: 'INV-O1' }).closest('tr'));
    expect(row.getByText('25/11/2026')).toBeInTheDocument();
    expect(row.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(row.getByText('₺89.998,00')).toBeInTheDocument();
  });

  test('applies the chosen dates and shows the filtered list', async () => {
    const user = userEvent.setup();
    getInvoices.mockResolvedValueOnce(invoices);
    getInvoices.mockResolvedValueOnce([invoices[1]]);
    render(<InvoicesPage />);
    await screen.findByRole('table');

    await user.type(screen.getByLabelText('From'), '2026-11-26');
    await user.type(screen.getByLabelText('To'), '2026-11-30');
    await user.click(screen.getByRole('button', { name: 'Show invoices' }));

    expect(getInvoices).toHaveBeenLastCalledWith({ from: '2026-11-26', to: '2026-11-30' });
    expect(await screen.findByRole('cell', { name: 'INV-O2' })).toBeInTheDocument();
    expect(screen.queryByRole('cell', { name: 'INV-O1' })).not.toBeInTheDocument();
  });

  test('does not call the server when the start date is after the end date', async () => {
    const user = userEvent.setup();
    getInvoices.mockResolvedValue(invoices);
    render(<InvoicesPage />);
    await screen.findByRole('table');

    await user.type(screen.getByLabelText('From'), '2026-12-01');
    await user.type(screen.getByLabelText('To'), '2026-11-01');
    await user.click(screen.getByRole('button', { name: 'Show invoices' }));

    expect(screen.getByRole('alert')).toHaveTextContent('The start date must be on or before the end date');
    expect(getInvoices).toHaveBeenCalledTimes(1);
  });

  test('Clear removes the dates and loads every invoice again', async () => {
    const user = userEvent.setup();
    getInvoices.mockResolvedValue(invoices);
    render(<InvoicesPage />);
    await screen.findByRole('table');

    await user.type(screen.getByLabelText('From'), '2026-11-26');
    await user.click(screen.getByRole('button', { name: 'Clear' }));

    expect(screen.getByLabelText('From')).toHaveValue('');
    expect(getInvoices).toHaveBeenLastCalledWith({ from: '', to: '' });
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  test('shows a message when no invoice is in the range', async () => {
    getInvoices.mockResolvedValue([]);
    render(<InvoicesPage />);

    expect(await screen.findByText('No invoices in this date range.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('shows an error and loads again on Try again', async () => {
    const user = userEvent.setup();
    getInvoices.mockRejectedValueOnce(new Error('Could not reach the server'));
    getInvoices.mockResolvedValueOnce(invoices);
    render(<InvoicesPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load invoices: Could not reach the server');

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(getInvoices).toHaveBeenCalledTimes(2);
  });
});