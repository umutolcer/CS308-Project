# Changelog

All notable changes to this project are listed here. Versions follow [Semantic Versioning](https://semver.org/). A new version is released from `dev` to `main` at the end of each sprint.

## [0.3.0] - 2026-12-10

The work of Sprint 3: checkout, invoices, order history and delivery, ratings and comments with approval, the product manager pages, and cart fixes.

### Checkout and orders
- Checkout page with the mock bank: login required, the delivery address starts with the home address, approved and declined cards, confirmation with the total (SCRUM-52)
- The customer's own orders, newest first, and an order history page with the status (SCRUM-57, SCRUM-58)
- Add to cart on the product detail page, disabled when the product is out of stock (SCRUM-75, with SCRUM-52)
- The cart API reports products that were removed or reduced because of the stock (SCRUM-76)
- A protected PDF invoice for each order, only for its owner or staff (SCRUM-63), and the invoice emailed after a successful payment (SCRUM-66)
- The invoice is shown on the order confirmation page right after payment, with a PDF download (SCRUM-64)
- The product page says "Only N left in stock" when 3 or fewer units are left (SCRUM-119)

### Product manager
- Delivery list with delivery ID, customer ID, product ID, quantity, total price, address and status; the status moves forward one step at a time, and two managers cannot both change it (SCRUM-60)
- Staff accounts for the demo with `npm run seed:staff`; passwords are never printed or committed (SCRUM-60)
- Delivery list page for product managers at `/manager/deliveries`, with filters and one-step status changes; other roles are sent away (SCRUM-61)
- Comment approval page at `/manager/comments` to approve or reject pending comments (SCRUM-73)
- Demo customers, a delivered order and a pending comment with `npm run seed:demo` (SCRUM-78)

### Ratings and comments
- Ratings from 1 to 5 stars on delivered products, with the average and the count (SCRUM-68)
- Comments only from customers with a delivered order, pending until a product manager approves or rejects them (SCRUM-71)
- Star rating on the product detail page for customers, with the average and the count (SCRUM-69)
- Approved comments on the product detail page and a comment form with a "waiting for approval" message (SCRUM-72)

### Fixed
- One `main` landmark on the login and register pages (SCRUM-80)
- Logged-in users are sent away from the login and register pages (SCRUM-116)
- An expired session logs the user out and asks them to log in again (SCRUM-115)
- Staff accounts no longer see cart actions (SCRUM-117)
- A customer who signs up during checkout now goes back to the checkout after logging in (SCRUM-118)

## [0.2.0] - 2026-11-21

First release to `main`. It contains the work of Sprint 1 and Sprint 2.

### Catalog
- Product and category schemas with the required product fields: ID, name, model, serial number, description, stock, price, warranty status and distributor info (SCRUM-18)
- Idempotent seed data for categories and products (SCRUM-19)
- Product list, category and product detail endpoints (SCRUM-20, SCRUM-22)
- Home page with products grouped by category (SCRUM-21)
- Product detail page (SCRUM-23)

### Search and sort
- Search products by name or description; out-of-stock products are still found (SCRUM-43)
- Sort by price or popularity, where popularity is the product view count (SCRUM-45)
- Search box and results page (SCRUM-44)
- Sort control on product lists (SCRUM-46)

### Accounts
- User schema with customer, sales manager, product manager and support agent roles (SCRUM-24)
- Register and login endpoints with JWT authentication (SCRUM-25, SCRUM-27)
- Register page with client-side validation (SCRUM-26)
- Login and logout (SCRUM-28)

### Cart and orders
- Guest cart kept in the browser with an Add to cart button (SCRUM-47)
- Authenticated cart API; the guest cart is merged into the saved cart on login (SCRUM-49, SCRUM-50)
- Cart page and cart item count in the navbar (SCRUM-38)
- Order endpoint with mock bank payment; only the last 4 card digits are stored (SCRUM-51)
- Stock is checked and decreased atomically when an order is placed (SCRUM-53)

### Infrastructure
- Express backend skeleton connected to MongoDB Atlas (SCRUM-11, SCRUM-12)
- React frontend with Vite (SCRUM-13)
- GitHub Actions runs backend and frontend tests and the build on every pull request (SCRUM-10)

### Fixed
- Generic error message for an invalid JSON body (SCRUM-11)
- Auth hardening (SCRUM-30, SCRUM-31, SCRUM-32)
- Database name added to `MONGODB_URI` in `.env.example` (SCRUM-12)

### Tests
- 359 backend tests and 238 frontend tests, all passing.

[0.3.0]: https://github.com/umutolcer/CS308-Project/releases/tag/v0.3.0
[0.2.0]: https://github.com/umutolcer/CS308-Project/releases/tag/v0.2.0
