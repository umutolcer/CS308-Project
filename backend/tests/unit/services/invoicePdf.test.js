const { PDFDocument, PDFName } = require('pdf-lib');
const { buildInvoiceData, generateInvoicePdf, wrapText } = require('../../../src/services/invoicePdf');

const ORDER_ID = '672b00000000000000000001';
const order = () => ({
  _id: ORDER_ID,
  user: '665f00000000000000000001',
  customerName: 'Orkun Kağan Yücel',
  createdAt: new Date('2026-11-30T09:00:00Z'),
  deliveryAddress: 'Sabancı Üniversitesi, Tuzla, İstanbul',
  items: [
    { product: '672b00000000000000000002', name: 'Kulaklık', quantity: 2, unitPrice: 12.5 },
  ],
  totalPrice: 25,
  payment: { cardLast4: '4242', transactionId: 'txn_private' },
});

describe('invoice data', () => {
  test('includes every invoice field using the saved order', () => {
    expect(buildInvoiceData(order(), 'Current account name')).toEqual({
      number: `INV-${ORDER_ID.toUpperCase()}`,
      date: '2026-11-30',
      customerName: 'Orkun Kağan Yücel',
      address: 'Sabancı Üniversitesi, Tuzla, İstanbul',
      items: [{ name: 'Kulaklık', quantity: 2, unitPrice: 12.5 }],
      total: 25,
      cardLast4: '4242',
    });
  });

  test('uses the account name for an older order without a name snapshot', () => {
    const saved = order();
    delete saved.customerName;
    expect(buildInvoiceData(saved, 'Old customer').customerName).toBe('Old customer');
  });

  test('does not use populated current product prices or names', () => {
    const saved = order();
    saved.items[0].product = { name: 'Changed name', price: 999, cost: 300 };
    expect(buildInvoiceData(saved).items).toEqual([
      { name: 'Kulaklık', quantity: 2, unitPrice: 12.5 },
    ]);
  });

  test('keeps the stored total rather than recalculating the charge', () => {
    const saved = order();
    saved.totalPrice = 24.99;
    expect(buildInvoiceData(saved).total).toBe(24.99);
  });

  test('never includes full card details, internal cost or the transaction id', () => {
    const saved = order();
    saved.payment.cardNumber = '4242424242424242';
    saved.payment.cvv = '123';
    saved.items[0].cost = 5;
    const data = JSON.stringify(buildInvoiceData(saved));
    expect(data).not.toMatch(/cardNumber|cvv|cost|transactionId|txn_private|4242424242424242/);
  });

  test.each(['4242424242424242', 'abcd', '424'])('refuses an invalid last4 value %s', (last4) => {
    const saved = order();
    saved.payment.cardLast4 = last4;
    expect(() => buildInvoiceData(saved)).toThrow('last four card digits');
  });

  test('keeps the same invoice number/date after the order status changes', () => {
    const saved = order();
    const original = buildInvoiceData(saved);
    saved.status = 'delivered';
    saved.updatedAt = new Date('2026-12-02T09:00:00Z');
    const current = buildInvoiceData(saved);
    expect(current.number).toBe(original.number);
    expect(current.date).toBe(original.date);
  });
});

describe('invoice text wrapping', () => {
  // A fixed-width font makes line lengths predictable without creating a PDF.
  const font = () => ({ widthOfTextAtSize: jest.fn((text) => Array.from(text).length) });

  test('wraps at spaces and preserves explicit line breaks', () => {
    expect(wrapText('one two three\nfour', font(), 11, 7)).toEqual(['one two', 'three', 'four']);
  });

  test('splits a long word without losing characters or overflowing the width', () => {
    const word = 'LongAddress'.repeat(400);
    const lines = wrapText(word, font(), 11, 80);
    expect(lines.join('')).toBe(word);
    expect(lines.every((line) => line.length > 0 && line.length <= 80)).toBe(true);
  });

  test('avoids repeatedly measuring every growing character prefix', () => {
    const measuredFont = font();
    const word = 'LongAddress'.repeat(400);
    wrapText(word, measuredFont, 11, 80);
    const measuredCharacters = measuredFont.widthOfTextAtSize.mock.calls
      .reduce((total, [text]) => total + text.length, 0);
    // A work bound is deterministic on both laptops and slow CI runners.
    // The previous character-by-character loop exceeds this bound.
    expect(measuredCharacters).toBeLessThan(word.length * 20);
    expect(measuredFont.widthOfTextAtSize.mock.calls.every(([text]) => text.length <= 256))
      .toBe(true);
  });

  test('keeps Unicode code points together when splitting a word', () => {
    expect(wrapText('ğ😀ş😀ı', font(), 11, 2)).toEqual(['ğ😀', 'ş😀', 'ı']);
  });
});

describe('invoice PDF generation (no database)', () => {
  test('returns a readable, single-page A4 PDF with invoice metadata', async () => {
    const bytes = await generateInvoicePdf(order());
    expect(Buffer.isBuffer(bytes)).toBe(true);
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe(`Invoice INV-${ORDER_ID.toUpperCase()}`);
    expect(pdf.getPage(0).getWidth()).toBeCloseTo(595.28, 1);
    expect(pdf.getCreationDate()).toEqual(order().createdAt);
  });

  test('embeds a Unicode font for Turkish names, addresses and product names', async () => {
    const bytes = await generateInvoicePdf(order());
    const pdf = await PDFDocument.load(bytes);
    const fonts = pdf.getPage(0).node.Resources().lookup(PDFName.of('Font'));
    const embedded = fonts.lookup(fonts.keys()[0]);
    expect(embedded.has(PDFName.of('ToUnicode'))).toBe(true);
  });

  test('paginates a full 50-line order instead of dropping its remaining items', async () => {
    const saved = order();
    saved.items = Array.from({ length: 50 }, (_, index) => ({
      name: `Product ${index + 1}`, quantity: 1, unitPrice: 10,
    }));
    saved.totalPrice = 500;
    const pdf = await PDFDocument.load(await generateInvoicePdf(saved));
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });

  test('wraps multiline addresses and very long words across pages', async () => {
    const saved = order();
    saved.deliveryAddress = 'İstanbul\n' + 'LongAddress'.repeat(400);
    const pdf = await PDFDocument.load(await generateInvoicePdf(saved));
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });

  test('does not mutate the saved order while rendering it', async () => {
    const saved = order();
    const before = JSON.stringify(saved);
    await generateInvoicePdf(saved);
    expect(JSON.stringify(saved)).toBe(before);
  });
});
