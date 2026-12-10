const nodemailer = require('nodemailer');
const { requireEnv } = require('../config/env');
const { generateInvoicePdf } = require('./invoicePdf');

// Read settings when sending, not during import. A missing SMTP setup should
// fail the email attempt, not prevent the store from starting or saving orders.
function readSmtpConfig(env = process.env) {
  const host = requireEnv('SMTP_HOST', env).trim();
  const user = requireEnv('SMTP_USER', env).trim();
  const pass = requireEnv('SMTP_PASS', env);
  const from = requireEnv('SMTP_FROM', env).trim();
  const portText = (env.SMTP_PORT ?? '587').trim();
  const port = Number(portText);
  if (!/^\d+$/.test(portText) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('SMTP_PORT must be an integer between 1 and 65535');
  }
  const secureText = (env.SMTP_SECURE ?? String(port === 465)).trim();
  if (!['true', 'false'].includes(secureText)) {
    throw new Error('SMTP_SECURE must be true or false');
  }

  const secure = secureText === 'true';
  return {
    from,
    options: {
      host, port, secure,
      requireTLS: !secure,
      auth: { user, pass },
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 10000,
      dnsTimeout: 5000,
      // The attachment is already a PDF Buffer; mail never needs files or URLs.
      disableFileAccess: true,
      disableUrlAccess: true,
      logger: false,
      debug: false,
    },
  };
}

// The caller passes a successfully saved order and its account from the DB.
// Throw on failure; the controller logs it while keeping the successful order.
async function sendInvoiceEmail(order, user) {
  const config = readSmtpConfig();
  const email = typeof user.email === 'string' ? user.email.trim() : '';
  // A single account address only, never an SMTP recipient list from a request.
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) {
    throw new Error('Invoice recipient must be a single email address');
  }

  const pdf = await generateInvoicePdf(order, user.name);
  const transport = nodemailer.createTransport(config.options);
  const info = await transport.sendMail({
    from: config.from,
    to: { address: email },
    subject: 'Your CS308 invoice',
    text: `Thank you for your purchase. Your invoice for order ${order._id} is attached.`,
    attachments: [{
      filename: `invoice-${order._id}.pdf`,
      content: pdf,
      contentType: 'application/pdf',
      contentDisposition: 'attachment',
    }],
  });
  if (!Array.isArray(info?.accepted) || info.accepted.length === 0) {
    throw new Error('SMTP did not accept the invoice recipient');
  }
  return { messageId: info.messageId };
}

module.exports = { readSmtpConfig, sendInvoiceEmail };
