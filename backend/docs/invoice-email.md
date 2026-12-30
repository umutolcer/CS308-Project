# SCRUM-66: invoice email after payment

Scope: Jira SCRUM-66 under SCRUM-65 and the Sprint 3 task distribution.
Depends on SCRUM-63's PDF generator. The invoice page and cart messages are
separate tasks.

## Flow

1. `POST /api/orders` authenticates the customer and loads their account.
2. The existing `createOrder` service validates the cart, reserves stock, charges
   the mock bank, and saves the order.
3. After that save succeeds, the controller calls `sendInvoiceEmail(order, user)`.
4. The email service generates the PDF using SCRUM-63 and attaches its Buffer to
   a Nodemailer SMTP message. The recipient is the saved account's email address,
   never an address supplied in the checkout request.
5. Checkout still returns `201 { order }`. An email/PDF/SMTP configuration failure
   is caught and logged with the order ID. It does not cancel the payment, delete
   the order, restore stock, or change the successful checkout response.

Mail is outside `createOrder`'s rollback block on purpose. No email is attempted
for a rejected payment, invalid order, or failed save. There is one awaited email
attempt per successful checkout; there is no automatic retry or resend endpoint.
SMTP acceptance is not proof that a real inbox received a message. A process
interruption between saving and mailing is not recovered by a durable queue in
this implementation. The protected PDF download endpoint remains available.

## Local SMTP settings

Copy the SMTP section of `.env.example` into your own `backend/.env`, replacing
the placeholders. Keep that file out of Git. The app already loads it through
`dotenv` in `server.js`; this task does not change or create a real `.env` file.

| Variable | Meaning |
| --- | --- |
| `SMTP_HOST` | Required SMTP hostname |
| `SMTP_PORT` | Port 1-65535; defaults to 587 |
| `SMTP_SECURE` | `true` for TLS from connection start (normally 465), `false` for STARTTLS (normally 587) |
| `SMTP_USER` | Required SMTP username |
| `SMTP_PASS` | Required SMTP password; preserved as entered |
| `SMTP_FROM` | Required sender, e.g. `CS308 Online Store <your-test-account@ethereal.email>` |

If secure is omitted, port 465 selects TLS; other ports select STARTTLS. STARTTLS
is required when `SMTP_SECURE=false`. Certificate checking stays enabled.
Connection, greeting and DNS timeouts are 5 seconds; SMTP socket inactivity
timeout is 10 seconds. These are connection settings, not a guarantee of the
total checkout duration.

Settings are checked only when attempting an email. Missing SMTP values do not
stop server startup or prevent an otherwise valid order. Raw SMTP errors,
credentials, account details and PDF contents are not logged. Debug logging is
disabled; email attachments cannot read files or URLs.

## Ethereal demo inbox

1. Open <https://ethereal.email/> and choose **Create Ethereal Account**. This is
   a manual setup step; no account is created by the application or unit tests.
2. Copy the displayed SMTP host, port, username and password into your local
   `.env`. Use the account address in `SMTP_FROM`. The example uses host
   `smtp.ethereal.email`, port `587`, secure `false`.
3. Restart the backend so it picks up those settings.
4. Log into the store as a customer and complete checkout with an approved mock
   card. The recipient remains that store account's email address.
5. Open the Ethereal account's message list. Find **Your CS308 invoice** and open
   its `invoice-<order-id>.pdf` attachment. Check that the invoice matches the
   saved order and its download endpoint.

Ethereal captures outgoing messages for inspection instead of delivering them
to the recipient's real inbox. Changing the SMTP provider later uses the same
environment settings; use a sender address allowed by that provider.

For the failure case, use an invalid SMTP password, restart, and place a new
approved order. It should still return 201 and retain the order and reserved
stock, with the order reference logged as an email failure. A declined mock
card (`4000 0000 0000 0002`) must not produce an invoice email.

## Dependency and tests

Nodemailer is pinned to `10.6.1` (released November 20, 2026). Its lockfile entry
has the registry integrity value. It requires Node 20+, matching the backend,
and has no additional runtime dependencies. Existing package records are unchanged.

New tests mock Nodemailer and PDF generation, including attachment contents,
recipient validation, SMTP configuration, transport/PDF failures and rejected
recipients. Controller tests use deferred promises to verify that email waits
for persistence and its failure preserves checkout success. The existing order
endpoint tests also cover the hook. No test contacts a real SMTP server or inbox.

Suggested commands from `backend`, after dependencies are available:

```sh
npm test -- --runInBand --runTestsByPath \
  tests/unit/services/invoiceEmail.test.js \
  tests/unit/controllers/orderInvoiceEmail.test.js \
  tests/unit/orderEndpoint.test.js
npm test -- --runInBand
```

Only static review was performed by the coding assistant. Dependencies were not
installed, tests were not run and no real email was sent. CI results and a manual
Ethereal delivery/PDF attachment check are pending.

References: [SMTP](https://nodemailer.com/smtp/),
[attachments](https://nodemailer.com/message/attachments/),
[Ethereal](https://ethereal.email/),
[Nodemailer 10.6.1 release](https://github.com/nodemailer/nodemailer/releases/tag/v10.6.1).
