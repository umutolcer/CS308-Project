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

  test.each([undefined, null, {}])('clearly rejects missing payment details %p', (payment) => {
    const saved = order();
    saved.payment = payment;
    expect(() => buildInvoiceData(saved)).toThrow('Invoice needs the last four card digits');
  });

  test.each([undefined, null, '', 'not-a-date', new Date(NaN)])(
    'clearly rejects a missing or invalid creation date %p', (createdAt) => {
      const saved = order();
      saved.createdAt = createdAt;
      expect(() => buildInvoiceData(saved)).toThrow('Invoice needs a valid order creation date');
    }
  );

  test('keeps the same invoice number/date after the order status changes', () => {
    const saved = order();
    const original = buildInvoiceData(saved);
    saved.status = 'delivered';
    saved.updatedAt = new Date('2026-12-02T09:00:00Z');
    const current = buildInvoiceData(saved);
    expect(current.number).toBe(original.number);
    expect(current.date).toBe(original.date);
  });

  test('keeps fields exactly at the limits intact', () => {
    const saved = order();
    saved.deliveryAddress = 'a'.repeat(500);
    saved.customerName = 'b'.repeat(200);
    saved.items[0].name = 'c'.repeat(200);
    const data = buildInvoiceData(saved);
    expect(data.address).toBe(saved.deliveryAddress);
    expect(data.customerName).toBe(saved.customerName);
    expect(data.items[0].name).toBe(saved.items[0].name);
  });

  test('bounds huge legacy fields without changing the saved order or amounts', () => {
    const saved = order();
    saved.deliveryAddress = 'a'.repeat(100000);
    saved.customerName = 'b'.repeat(100000);
    saved.items[0].name = 'c'.repeat(100000);
    saved.items[0].quantity = 3;
    saved.items[0].unitPrice = 10.1666;
    saved.totalPrice = 30.5;
    const before = JSON.stringify(saved);

    const data = buildInvoiceData(saved);

    expect(data.address).toHaveLength(500);
    expect(data.customerName).toHaveLength(200);
    expect(data.items[0].name).toHaveLength(200);
    expect(data.address.endsWith('...')).toBe(true);
    expect(data.customerName.endsWith('...')).toBe(true);
    expect(data.items[0].name.endsWith('...')).toBe(true);
    expect(data.items[0].quantity).toBe(3);
    expect(data.items[0].unitPrice).toBe(10.1666);
    expect(data.total).toBe(30.5);
    expect(JSON.stringify(saved)).toBe(before);
  });

  test('also bounds the current account name when an old order has no name snapshot', () => {
    const saved = order();
    delete saved.customerName;
    const data = buildInvoiceData(saved, 'a'.repeat(100000));
    expect(data.customerName).toHaveLength(200);
    expect(data.customerName.endsWith('...')).toBe(true);
  });

  test('does not split a Unicode surrogate pair at the truncation boundary', () => {
    const saved = order();
    saved.customerName = 'ğ'.repeat(196) + '😀' + 'a'.repeat(1000);
    expect(buildInvoiceData(saved).customerName).toBe('ğ'.repeat(196) + '...');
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
  test('rejects an unsaved order instead of inventing an invoice date', async () => {
    const saved = order();
    delete saved.createdAt;
    await expect(generateInvoicePdf(saved)).rejects.toThrow('Invoice needs a valid order creation date');
  });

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

  test('renders huge legacy fields within a bounded PDF', async () => {
    const saved = order();
    saved.deliveryAddress = 'İstanbul\n' + 'LongAddress'.repeat(10000);
    saved.customerName = 'b'.repeat(100000);
    saved.items[0].name = 'c'.repeat(100000);
    const pdf = await PDFDocument.load(await generateInvoicePdf(saved));
    expect(pdf.getPageCount()).toBe(1);
  });

  test('does not mutate the saved order while rendering it', async () => {
    const saved = order();
    const before = JSON.stringify(saved);
    await generateInvoicePdf(saved);
    expect(JSON.stringify(saved)).toBe(before);
  });
});

describe('invoice font file cache', () => {
  // Isolate the module so each test starts with an empty font cache.
  function freshGenerator() {
    let generate;
    jest.isolateModules(() => {
      generate = require('../../../src/services/invoicePdf').generateInvoicePdf;
    });
    return generate;
  }

  test('reads the font once for concurrent and subsequent invoices', async () => {
    const read = jest.spyOn(require('node:fs/promises'), 'readFile');
    try {
      const generate = freshGenerator();
      const invoices = await Promise.all([generate(order()), generate(order())]);
      invoices.push(await generate(order()));

      expect(read).toHaveBeenCalledTimes(1);
      expect(read).toHaveBeenCalledWith(expect.stringMatching(/DejaVuSans\.ttf$/));
      // Bytes are cached; fonts and PDF documents must still be independent.
      for (const bytes of invoices) {
        const pdf = await PDFDocument.load(bytes);
        expect(pdf.getPageCount()).toBe(1);
        expect(pdf.getTitle()).toBe(`Invoice INV-${ORDER_ID.toUpperCase()}`);
      }
    } finally {
      read.mockRestore();
    }
  });

  test('allows a later invoice to retry after a failed font read', async () => {
    const read = jest.spyOn(require('node:fs/promises'), 'readFile')
      .mockRejectedValueOnce(new Error('Font temporarily unavailable'));
    try {
      const generate = freshGenerator();
      await expect(generate(order())).rejects.toThrow('Font temporarily unavailable');
      const pdf = await PDFDocument.load(await generate(order()));
      expect(pdf.getPageCount()).toBe(1);
      expect(read).toHaveBeenCalledTimes(2);
    } finally {
      read.mockRestore();
    }
  });
});
