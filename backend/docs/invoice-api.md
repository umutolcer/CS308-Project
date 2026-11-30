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
- Payment: only the last four card digits. No full card number, CVV, internal
  product cost, or payment transaction ID is included in the invoice data.

Orders are already saved only after payment approval by `createOrder`; all three
existing statuses (`processing`, `in-transit`, `delivered`) are paid orders and
can have an invoice. This endpoint never charges a card or changes an order.

## PDF implementation

`src/services/invoicePdf.js` separates selecting invoice data from PDF layout.
`generateInvoicePdf(order, customerName)` returns a Buffer and can be reused for
the later email attachment. It writes no PDF files to disk and starts no browser.
Long text wraps to the available width; long orders continue onto numbered A4
pages. DejaVu Sans is embedded for Turkish text, with its license beside the font.

New dependency declarations are pinned: `pdf-lib` 1.17.1 and `@pdf-lib/fontkit`
1.1.1. Their lockfile entries include registry integrity values. No existing
dependency version was changed. Font source: the unmodified DejaVu Sans font
bundled with LibreOffice; license: <https://dejavu-fonts.github.io/License.html>.
Library API reference: <https://pdf-lib.js.org/docs/api/classes/pdfdocument>.

## Verification

Tests added for access control, current staff roles, deleted accounts, malformed
IDs, old order name fallback, error propagation, binary response headers,
invoice fields, sensitive-field exclusion, PDF parsing, Turkish font embedding,
pagination and name snapshots at checkout.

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

Implementation was reviewed statically. Dependencies were not installed, tests
were not executed, and a sample PDF was not rendered locally by the coding
assistant. CI/runtime results and visual PDF verification are still pending.
