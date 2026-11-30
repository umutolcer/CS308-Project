const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { PDFDocument, PageSizes, rgb } = require('pdf-lib');
const fontkit = require('@pdf-lib/fontkit');

const FONT_PATH = path.join(__dirname, '../assets/fonts/DejaVuSans.ttf');
const MARGIN = 48;
const FONT_SIZE = 11;
const LINE_HEIGHT = 17;
const INK = rgb(0.12, 0.16, 0.22);

// Select invoice fields explicitly. Prices, address and total come from the
// saved order, not today's Product/User data or values sent with the request.
function buildInvoiceData(order, customerName) {
  if (!/^\d{4}$/.test(order.payment.cardLast4)) {
    throw new Error('Invoice needs the last four card digits');
  }
  return {
    number: `INV-${String(order._id).toUpperCase()}`,
    date: new Date(order.createdAt).toISOString().slice(0, 10),
    customerName: order.customerName || customerName || 'Customer account unavailable',
    address: order.deliveryAddress,
    items: order.items.map(({ name, quantity, unitPrice }) => ({ name, quantity, unitPrice })),
    total: order.totalPrice,
    cardLast4: order.payment.cardLast4,
  };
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
      if (font.widthOfTextAtSize(candidate, size) <= width) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const character of word) {
        if (line && font.widthOfTextAtSize(line + character, size) > width) {
          lines.push(line);
          line = '';
        }
        line += character;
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
  const font = await pdf.embedFont(await readFile(FONT_PATH), { subset: true });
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

module.exports = { buildInvoiceData, generateInvoicePdf };
