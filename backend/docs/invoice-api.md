# SCRUM-63: invoice PDF

Scope: Sprint 3 Task Distribution, SCRUM-63 under SCRUM-62, and Jira's
`GET /api/orders/:id/invoice` requirement. The invoice page (SCRUM-64), email
(SCRUM-66), and cart messages (SCRUM-76) are separate tasks.

## Request and response

```http
GET /api/orders/672b00000000000000000001/invoice
Authorization: Bearer <token>
```

Success: `200`, binary PDF bytes (not JSON or a URL).

```http
Content-Type: application/pdf
Content-Disposition: attachment; filename="invoice-672b00000000000000000001.pdf"
Cache-Control: private, no-store
X-Content-Type-Options: nosniff
```

The frontend should fetch with the existing Bearer token, check the response
status, and read `response.blob()` to display or download the PDF. A plain link
does not send the token from localStorage. No frontend changes are included here.

Errors use the existing `{ "error": "..." }` JSON format:

| Status | Meaning |
| --- | --- |
| 400 | Invalid order ID |
| 401 | Missing/invalid/expired token, invalid subject, or deleted account |
| 403 | Existing order belongs to someone else and viewer is not staff |
| 404 | Order does not exist |
| 500 | Unexpected database or PDF error; internal details are not returned |

The existing account is loaded before granting access. Staff means the three
staff roles in the User model: `sales_manager`, `product_manager`, `support_agent`.
The controller uses the shared `User.STAFF_ROLES` list, which also supplies the
staff entries in the User role enum. Other roles are not implicitly staff.
The role comes from the current database record, so an outdated staff token alone
does not grant access. Request body/query user IDs and roles are ignored.

## Invoice contents

- Number: `INV-` followed by the full uppercase order ID. This is stable and
  unique per order; it does not require a new invoice counter or database write.
- Date: order creation date in UTC, not the download date.
- Customer name: saved at checkout in the optional `Order.customerName` field.
  Existing orders fall back to their owner's current name. If that old account
  was deleted, staff can still download with `Customer account unavailable`.
- Address: the order's saved delivery address, never today's home address.
- Items: saved product names, quantities, unit prices, and line totals.
- Total: the saved order total. Currency is TRY, matching the existing frontend.
  As at checkout, line totals use the saved unit price without rounding it first.
  Amounts are displayed to two decimals; the invoice does not recalculate or
  change the saved charge to fit rounded display prices.
- Payment: only the last four card digits. No full card number, CVV, internal
  product cost, or payment transaction ID is included in the invoice data.

Orders are already saved only after payment approval by `createOrder`; all three
existing statuses (`processing`, `in-transit`, `delivered`) are paid orders and
can have an invoice. This endpoint never charges a card or changes an order.

## PDF implementation

`src/services/invoicePdf.js` separates selecting invoice data from PDF layout.
`generateInvoicePdf(order, customerName)` returns a Buffer and can be reused for
the later email attachment. It writes no PDF files to disk and starts no browser.
Missing/invalid order creation dates and missing/invalid last four card digits
produce explicit errors; the generator never substitutes today's date. Callers
must pass a saved order, including its creation timestamp and payment details.
Font bytes are loaded lazily once per process and shared by concurrent requests.
Each PDF embeds its own font subset; a failed file read can be retried by a later
request.
Long text wraps to the available width; long orders continue onto numbered A4
pages. DejaVu Sans is embedded for Turkish text, with its license beside the font.

Checkout accepts delivery addresses of at most 500 UTF-16 code units after
trimming, including when the account's home address is used. Longer addresses
return 400 before product lookup, stock reservation or payment. The Order schema
enforces the same limit through the shared `src/utils/orderLimits.js` constants.

For legacy orders, `buildInvoiceData` limits the rendered address to 500 and
customer/product names to 200 code units, before normalization, font measurement
or wrapping. Shortened fields end in `...` within the limit. Stored order data,
quantities, prices and the charged total are unchanged. This also bounds the PDF
work for previously saved oversized text. DejaVu Sans covers Turkish characters
but not all emoji or CJK characters.

New dependency declarations are pinned: `pdf-lib` 1.17.1 and `@pdf-lib/fontkit`
1.1.1. Their lockfile entries include registry integrity values. No existing
dependency version was changed. Font source: the unmodified DejaVu Sans font
bundled with LibreOffice; license: <https://dejavu-fonts.github.io/License.html>.
Library API reference: <https://pdf-lib.js.org/docs/api/classes/pdfdocument>.

## Verification

Tests added for access control, current staff roles, deleted accounts, malformed
IDs, old order name fallback, error propagation, binary response headers,
invoice fields, sensitive-field exclusion, PDF parsing, Turkish font embedding,
pagination, name snapshots at checkout, address boundaries and oversized legacy
invoice fields, invalid dates/payment details, concurrent font reuse and retry
after a failed font read.

Suggested checks, to be run from `backend` after dependencies are available:

```sh
npm test -- --runInBand --runTestsByPath \
  tests/unit/services/invoicePdf.test.js \
  tests/unit/controllers/invoiceController.test.js \
  tests/unit/invoiceEndpoint.test.js \
  tests/unit/models/order.test.js \
  tests/unit/services/orderService.test.js
npm test -- --runInBand
```

For current automated results, use the latest backend check on PR #38:
<https://github.com/umutolcer/CS308-Project/pull/38/checks>.
Visual verification: open a generated PDF, compare its fields and total with the
saved order, and check Turkish text and a multi-page order. A passing automated
check does not by itself verify the visual layout.
