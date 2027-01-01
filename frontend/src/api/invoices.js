import { apiGet } from './client';

/*
 * GET /api/invoices?from=YYYY-MM-DD&to=YYYY-MM-DD (SCRUM-109)
 * -> { invoices: [{ orderId, invoiceNumber, createdAt, customerName, totalPrice }] }
 * Both dates are optional. The PDF of one invoice comes from GET /api/orders/:id/invoice.
 */

const isNonEmptyString = (value) => typeof value === 'string' && value.length > 0;

function isInvoice(invoice) {
  return Boolean(invoice) &&
    isNonEmptyString(invoice.orderId) &&
    isNonEmptyString(invoice.invoiceNumber) &&
    isNonEmptyString(invoice.createdAt) &&
    isNonEmptyString(invoice.customerName) &&
    Number.isFinite(invoice.totalPrice) && invoice.totalPrice >= 0;
}

// Reject a malformed response instead of showing a half-empty table
export async function getInvoices({ from, to } = {}) {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const query = params.toString();

  const result = await apiGet(`/invoices${query ? `?${query}` : ''}`);
  if (!result || !Array.isArray(result.invoices) || !result.invoices.every(isInvoice)) {
    throw new Error('The server returned an invalid invoice list');
  }
  return result.invoices;
}