// Guests and customers can shop. Staff accounts cannot place orders (the backend
// answers 403), so they get no cart actions either.
export function canShop(user) {
  return !user?.role || user.role === 'customer';
}
