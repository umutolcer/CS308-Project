import { describe, expect, test } from 'vitest';

import { canCancel, getStatusLabel } from '../../src/utils/orderStatus';

describe('getStatusLabel', () => {
  test.each([
    ['processing', 'Processing'],
    ['in-transit', 'In transit'],
    ['delivered', 'Delivered'],
    ['cancelled', 'Cancelled'],
  ])('maps %s to "%s"', (status, label) => {
    expect(getStatusLabel(status)).toBe(label);
  });

  test.each([undefined, '', 'shipped'])('falls back to "Unknown" for %s', (status) => {
    expect(getStatusLabel(status)).toBe('Unknown');
  });
});

describe('canCancel', () => {
  test('allows a processing order', () => {
    expect(canCancel('processing')).toBe(true);
  });

  test.each(['in-transit', 'delivered', 'cancelled', undefined])('refuses %s', (status) => {
    expect(canCancel(status)).toBe(false);
  });
});
