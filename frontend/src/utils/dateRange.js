const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Both values come from <input type="date">, so they are "YYYY-MM-DD" or "".
// Same-format dates compare correctly as plain strings.
export function validateDateRange(from, to) {
  if (from && !DATE_PATTERN.test(from)) return 'Enter a valid start date';
  if (to && !DATE_PATTERN.test(to)) return 'Enter a valid end date';
  if (from && to && from > to) return 'The start date must be on or before the end date';
  return '';
}