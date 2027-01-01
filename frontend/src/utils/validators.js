const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TAX_ID_PATTERN = /^\d{10,11}$/;

export function validateEmail(email) {
  const value = email.trim();
  if (!value) return 'Email is required';
  if (!EMAIL_REGEX.test(value)) return 'Enter a valid email address';
  return '';
}

export function validatePassword(password) {
  if (!password) return 'Password is required';
  if (password.length < 8) return 'Password must be at least 8 characters';
  return '';
}

export function validateName(name) {
  if (!name.trim()) return 'Name is required';
  return '';
}

export function validateHomeAddress(address) {
  if (!address.trim()) return 'Home address is required';
  return '';
}

export function validateTaxId(taxId) {
  const value = taxId.trim();
  if (!value) return 'Tax ID is required';
  if (!TAX_ID_PATTERN.test(value)) return 'Tax ID must be 10 or 11 digits';
  return '';
}