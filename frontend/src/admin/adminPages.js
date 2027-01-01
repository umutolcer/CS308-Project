// The pages of the manager area (/admin) and the roles that may open each one.
// The sidebar shows only the pages of the logged-in role, and the route of each
// page checks the same roles. The backend checks the role again on every request.
//
// A new manager page (products, categories, prices and discounts, invoices) adds
// one line here and one <Route> under "admin" in App.jsx.
export const ADMIN_ROLES = ['product_manager', 'sales_manager'];

export const ADMIN_PAGES = [
  { path: 'deliveries', label: 'Deliveries', roles: ['product_manager'] },
  { path: 'comments', label: 'Comments', roles: ['product_manager'] },
  { path: 'prices', label: 'Prices & discounts', roles: ['sales_manager'] },
];

export function isAdminRole(role) {
  return ADMIN_ROLES.includes(role);
}

// The pages a role may open, in sidebar order
export function adminPagesFor(role) {
  return ADMIN_PAGES.filter((page) => page.roles.includes(role));
}

// The roles of one page, for its route guard
export function rolesForAdminPage(path) {
  return ADMIN_PAGES.find((page) => page.path === path)?.roles ?? [];
}
