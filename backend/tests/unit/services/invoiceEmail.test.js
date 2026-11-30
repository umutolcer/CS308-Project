jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));
jest.mock('../../../src/services/invoicePdf', () => ({ generateInvoicePdf: jest.fn() }));

const nodemailer = require('nodemailer');
const { generateInvoicePdf } = require('../../../src/services/invoicePdf');
const { readSmtpConfig, sendInvoiceEmail } = require('../../../src/services/invoiceEmail');

const SMTP = {
  SMTP_HOST: 'smtp.ethereal.email', SMTP_PORT: '587', SMTP_SECURE: 'false',
  SMTP_USER: 'test-user@ethereal.email', SMTP_PASS: 'test-password',
  SMTP_FROM: 'CS308 Online Store <test-user@ethereal.email>',
};
const USER = { name: 'Orkun Kağan Yücel', email: 'owner@example.com' };
const ORDER = { _id: '672b00000000000000000001', customerName: USER.name };
const PDF = Buffer.from('%PDF-1.7\ninvoice-test');

describe('SMTP configuration', () => {
  test('configures authenticated STARTTLS for port 587', () => {
    const config = readSmtpConfig(SMTP);
    expect(config.from).toBe(SMTP.SMTP_FROM);
    expect(config.options).toEqual(expect.objectContaining({
      host: SMTP.SMTP_HOST, port: 587, secure: false, requireTLS: true,
      auth: { user: SMTP.SMTP_USER, pass: SMTP.SMTP_PASS },
      disableFileAccess: true, disableUrlAccess: true, debug: false, logger: false,
    }));
  });

  test('defaults to TLS from the start for port 465 when secure is omitted', () => {
    const config = readSmtpConfig({ ...SMTP, SMTP_PORT: '465', SMTP_SECURE: undefined });
    expect(config.options.secure).toBe(true);
    expect(config.options.requireTLS).toBe(false);
  });

  test('defaults to port 587 and STARTTLS when optional settings are omitted', () => {
    const config = readSmtpConfig({ ...SMTP, SMTP_PORT: undefined, SMTP_SECURE: undefined });
    expect(config.options.port).toBe(587);
    expect(config.options.secure).toBe(false);
    expect(config.options.requireTLS).toBe(true);
  });

  test('keeps password characters including spaces unchanged', () => {
    expect(readSmtpConfig({ ...SMTP, SMTP_PASS: ' pass with spaces ' }).options.auth.pass)
      .toBe(' pass with spaces ');
  });

  test.each(['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'])(
    'rejects missing %s with its setting name, without credentials', (name) => {
      expect(() => readSmtpConfig({ ...SMTP, [name]: '' })).toThrow(`${name} is not set`);
    }
  );

  test('rejects a blank host instead of using localhost', () => {
    expect(() => readSmtpConfig({ ...SMTP, SMTP_HOST: '   ' })).toThrow('SMTP_HOST is not set');
  });

  test.each(['0', '65536', '587.5', 'abc', ''])('rejects invalid SMTP port %p', (port) => {
    expect(() => readSmtpConfig({ ...SMTP, SMTP_PORT: port })).toThrow('SMTP_PORT must be an integer');
  });

  test.each(['yes', '1', 'FALSE'])('rejects ambiguous secure setting %p', (secure) => {
    expect(() => readSmtpConfig({ ...SMTP, SMTP_SECURE: secure })).toThrow('SMTP_SECURE must be true or false');
  });
});

describe('sendInvoiceEmail with a mocked mail transport', () => {
  const previousEnv = {};
  let transport;

  beforeAll(() => {
    for (const name of Object.keys(SMTP)) previousEnv[name] = process.env[name];
  });
  beforeEach(() => {
    jest.resetAllMocks();
    Object.assign(process.env, SMTP);
    transport = { sendMail: jest.fn().mockResolvedValue({ accepted: [USER.email], messageId: 'mail-1' }) };
    nodemailer.createTransport.mockReturnValue(transport);
    generateInvoicePdf.mockResolvedValue(PDF);
  });
  afterEach(() => {
    for (const [name, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  test('attaches the PDF from SCRUM-63 and addresses only the saved account', async () => {
    const result = await sendInvoiceEmail(ORDER, USER);
    expect(nodemailer.createTransport).toHaveBeenCalledWith(readSmtpConfig(SMTP).options);
    expect(generateInvoicePdf).toHaveBeenCalledWith(ORDER, USER.name);
    expect(transport.sendMail).toHaveBeenCalledTimes(1);
    expect(transport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: SMTP.SMTP_FROM,
      to: { address: USER.email },
      attachments: [{
        filename: `invoice-${ORDER._id}.pdf`, content: PDF,
        contentType: 'application/pdf', contentDisposition: 'attachment',
      }],
    }));
    expect(result).toEqual({ messageId: 'mail-1' });
  });

  test('does not render a PDF or open a transport when SMTP is not configured', async () => {
    delete process.env.SMTP_PASS;
    await expect(sendInvoiceEmail(ORDER, USER)).rejects.toThrow('SMTP_PASS is not set');
    expect(generateInvoicePdf).not.toHaveBeenCalled();
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });

  test.each([undefined, '', 'not-an-email', 'owner@example.com,other@example.com', 'owner@example.com\r\nBcc: x@example.com'])(
    'rejects an invalid or multiple recipient %p', async (email) => {
      await expect(sendInvoiceEmail(ORDER, { ...USER, email })).rejects.toThrow('single email address');
      expect(generateInvoicePdf).not.toHaveBeenCalled();
      expect(transport.sendMail).not.toHaveBeenCalled();
    }
  );

  test('does not attempt delivery when PDF creation fails', async () => {
    generateInvoicePdf.mockRejectedValue(new Error('PDF failed'));
    await expect(sendInvoiceEmail(ORDER, USER)).rejects.toThrow('PDF failed');
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });

  test('propagates a transport setup failure for the controller to handle', async () => {
    nodemailer.createTransport.mockImplementation(() => { throw new Error('setup failed'); });
    await expect(sendInvoiceEmail(ORDER, USER)).rejects.toThrow('setup failed');
  });

  test('propagates an SMTP failure without retrying the email', async () => {
    transport.sendMail.mockRejectedValue(new Error('SMTP authentication failed'));
    await expect(sendInvoiceEmail(ORDER, USER)).rejects.toThrow('SMTP authentication failed');
    expect(transport.sendMail).toHaveBeenCalledTimes(1);
  });

  test('treats a response with no accepted recipients as an email failure', async () => {
    transport.sendMail.mockResolvedValue({ accepted: [], rejected: [USER.email] });
    await expect(sendInvoiceEmail(ORDER, USER)).rejects.toThrow('SMTP did not accept');
  });
});
