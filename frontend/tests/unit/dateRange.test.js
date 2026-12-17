import { describe, expect, test } from 'vitest';

import { validateDateRange } from '../../src/utils/dateRange';

describe('validateDateRange', () => {
  test.each([
    ['both empty', '', ''],
    ['only from', '2026-11-01', ''],
    ['only to', '', '2026-11-30'],
    ['same day', '2026-11-05', '2026-11-05'],
    ['from before to', '2026-11-01', '2026-11-30'],
  ])('accepts %s', (_name, from, to) => {
    expect(validateDateRange(from, to)).toBe('');
  });

  test('rejects a start date after the end date', () => {
    expect(validateDateRange('2026-12-01', '2026-11-30')).toBe(
      'The start date must be on or before the end date',
    );
  });

  test('rejects a badly formatted start date', () => {
    expect(validateDateRange('01/11/2026', '')).toBe('Enter a valid start date');
  });

  test('rejects a badly formatted end date', () => {
    expect(validateDateRange('', 'tomorrow')).toBe('Enter a valid end date');
  });
});