const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { PDFDocument, PageSizes, rgb } = require('pdf-lib');
const fontkit = require('@pdf-lib/fontkit');
const { MAX_DELIVERY_ADDRESS_LENGTH, MAX_INVOICE_NAME_LENGTH } = require('../utils/orderLimits');

const FONT_PATH = path.join(__dirname, '../assets/fonts/DejaVuSans.ttf');
const MARGIN = 48;
const FONT_SIZE = 11;
const LINE_HEIGHT = 17;
const INK = rgb(0.12, 0.16, 0.22);

let fontBytesPromise;

// Share the file read even when invoices arrive together. Each PDF still gets
// its own embedded font. A failed read can be retried on the next request.
function loadFontBytes() {
  if (!fontBytesPromise) {
    fontBytesPromise = readFile(FONT_PATH).catch((error) => {
      fontBytesPromise = undefined;
      throw error;
    });
  }
  return fontBytesPromise;
}

// Limit text before normalization, measuring or wrapping. Old orders may have
// values larger than today's checkout limit. The stored order stays unchanged.
function limitInvoiceText(value, maxLength) {
  const text = String(value);
  if (text.length <= maxLength) return text;
  let shortened = text.slice(0, maxLength - 3);
  // Avoid leaving half of a Unicode surrogate pair at the cut point.
  if (/[\uD800-\uDBFF]$/.test(shortened)) shortened = shortened.slice(0, -1);
  return `${shortened}...`;
}

// Select invoice fields explicitly. Prices, address and total come from the
// saved order, not today's Product/User data or values sent with the request.
function buildInvoiceData(order, customerName) {
  const createdAt = new Date(order?.createdAt);
  if (order?.createdAt == null || !Number.isFinite(createdAt.getTime())) {
    throw new Error('Invoice needs a valid order creation date');
  }
  if (!/^\d{4}$/.test(order.payment?.cardLast4)) {
    throw new Error('Invoice needs the last four card digits');
  }
  return {
    number: `INV-${String(order._id).toUpperCase()}`,
    date: createdAt.toISOString().slice(0, 10),
    customerName: limitInvoiceText(
      order.customerName || customerName || 'Customer account unavailable', MAX_INVOICE_NAME_LENGTH
    ),
    address: limitInvoiceText(order.deliveryAddress, MAX_DELIVERY_ADDRESS_LENGTH),
    items: order.items.map(({ name, quantity, unitPrice }) => ({
      name: limitInvoiceText(name, MAX_INVOICE_NAME_LENGTH), quantity, unitPrice,
    })),
    total: order.totalPrice,
    cardLast4: order.payment.cardLast4,
  };
}

// Find a fitting prefix without shaping the text again for every new letter.
// First double the candidate length, then narrow down the last fitting length.
function fittingPrefix(characters, offset, font, size, width) {
  const remaining = characters.length - offset;
  const fits = (length) => font.widthOfTextAtSize(
    characters.slice(offset, offset + length).join(''), size
  ) <= width;

  let low = 1;
  let high = 1;
  while (high < remaining && fits(high)) {
    low = high;
    high = Math.min(high * 2, remaining);
  }

  let length = 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (fits(middle)) {
      length = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return length;
}

// Wrap text by measured font width, including a single long word without spaces.
// User text is always drawn as text, never interpreted as HTML or PDF commands.
function wrapText(value, font, size, width) {
  const text = String(value).normalize('NFC').replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x09\x0B-\x1F\x7F]/g, ' ');
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      // Do not ask the font engine to shape a whole multi-thousand-letter word.
      // Normal words use the fast path; long ones are measured in prefixes below.
      if (word.length <= 128 && font.widthOfTextAtSize(candidate, size) <= width) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      // Code points keep a Unicode character together when splitting a word.
      const characters = Array.from(word);
      let offset = 0;
      while (offset < characters.length) {
        const length = fittingPrefix(characters, offset, font, size, width);
        line = characters.slice(offset, offset + length).join('');
        offset += length;
        if (offset < characters.length) lines.push(line);
      }
    }
    lines.push(line);
  }
  return lines;
}

const money = (value) => `TRY ${value.toFixed(2)}`;

// Returns a Buffer for both the download endpoint and SCRUM-66's email
// attachment. Nothing is written to disk and no browser/process is started.
async function generateInvoicePdf(order, customerName) {
  const data = buildInvoiceData(order, customerName);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  // Embedding the font makes Turkish names/addresses work on any machine.
  const font = await pdf.embedFont(await loadFontBytes(), { subset: true });
  pdf.setTitle(`Invoice ${data.number}`);
  pdf.setAuthor('CS308 Online Store');
  pdf.setCreationDate(new Date(order.createdAt));

  let page;
  let y;
  const width = PageSizes.A4[0] - MARGIN * 2;

  function newPage() {
    page = pdf.addPage(PageSizes.A4);
    const top = page.getHeight() - MARGIN;
    page.drawText('INVOICE', { x: MARGIN, y: top, font, size: 22, color: INK });
    page.drawText('CS308 Online Store', { x: 380, y: top, font, size: 10, color: INK });
    page.drawText(data.number, { x: MARGIN, y: top - 25, font, size: 10, color: INK });
    y = top - 58;
  }

  function paragraph(text, size = FONT_SIZE) {
    for (const line of wrapText(text, font, size, width)) {
      if (y < MARGIN + LINE_HEIGHT) newPage();
      page.drawText(line, { x: MARGIN, y, font, size, color: INK });
      y -= LINE_HEIGHT;
    }
  }

  newPage();
  paragraph(`Date (UTC): ${data.date}`);
  paragraph(`Customer: ${data.customerName}`);
  paragraph(`Delivery address: ${data.address}`);
  paragraph(`Paid with card ending in ${data.cardLast4}`);
  y -= 10;
  paragraph('ITEMS', 13);

  for (const [index, item] of data.items.entries()) {
    // Keep the beginning of an item with its price when there is room on a page.
    if (y < MARGIN + LINE_HEIGHT * 4) newPage();
    paragraph(`${index + 1}. ${item.name}`);
    paragraph(`Quantity: ${item.quantity} | Unit price: ${money(item.unitPrice)}`);
    paragraph(`Line total: ${money(item.quantity * item.unitPrice)}`);
    y -= 10;
  }

  if (y < MARGIN + LINE_HEIGHT * 3) newPage();
  paragraph(`TOTAL: ${money(data.total)}`, 14);
  paragraph('Payment approved. Thank you for your purchase.');

  const pages = pdf.getPages();
  pages.forEach((sheet, index) => {
    sheet.drawText(`Page ${index + 1} of ${pages.length}`, {
      x: MARGIN, y: 25, font, size: 9, color: INK,
    });
  });
  return Buffer.from(await pdf.save());
}

module.exports = { buildInvoiceData, generateInvoicePdf, wrapText };
