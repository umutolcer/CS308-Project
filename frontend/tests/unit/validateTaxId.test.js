import { describe, expect, test } from 'vitest';

import { validateTaxId } from '../../src/utils/validators';

describe('validateTaxId', () => {
  test.each(['1234567890', '12345678901'])('accepts %s', (value) => {
    expect(validateTaxId(value)).toBe('');
  });

  test('ignores spaces around the number', () => {
    expect(validateTaxId('  1234567890 ')).toBe('');
  });

  test.each(['', '   '])('requires a value: "%s"', (value) => {
    expect(validateTaxId(value)).toBe('Tax ID is required');
  });

  test.each([
    ['too short', '123456789'],
    ['too long', '123456789012'],
    ['letters', '12345abcde'],
    ['dashes', '123-456-7890'],
    ['inner spaces', '12345 67890'],
  ])('rejects %s', (_name, value) => {
    expect(validateTaxId(value)).toBe('Tax ID must be 10 or 11 digits');
  });
});