import { describe, expect, test } from 'vitest';

import {
  ORDER_STATUSES,
  isDeliveryCompleted,
  isDeliveryPending,
  isOrderStatus,
  nextOrderStatus,
  orderStatusLabel,
} from '../../src/utils/deliveryStatus';

describe('ORDER_STATUSES', () => {
  test('lists the three statuses from the requirements in order', () => {
    expect(ORDER_STATUSES).toEqual(['processing', 'in-transit', 'delivered']);
  });
});

describe('isOrderStatus', () => {
  test('accepts every known status', () => {
    ORDER_STATUSES.forEach((status) => expect(isOrderStatus(status)).toBe(true));
    expect(isOrderStatus('cancelled')).toBe(true);
  });

  test('rejects unknown values', () => {
    expect(isOrderStatus('shipped')).toBe(false);
    expect(isOrderStatus('')).toBe(false);
    expect(isOrderStatus(undefined)).toBe(false);
  });
});

describe('orderStatusLabel', () => {
  test('returns a readable label for each status', () => {
    expect(orderStatusLabel('processing')).toBe('Processing');
    expect(orderStatusLabel('in-transit')).toBe('In transit');
    expect(orderStatusLabel('delivered')).toBe('Delivered');
    expect(orderStatusLabel('cancelled')).toBe('Cancelled');
  });

  test('shows an unknown status as it is', () => {
    expect(orderStatusLabel('lost')).toBe('lost');
  });
});

describe('isDeliveryCompleted', () => {
  test('is true only for delivered orders', () => {
    expect(isDeliveryCompleted('delivered')).toBe(true);
    expect(isDeliveryCompleted('in-transit')).toBe(false);
    expect(isDeliveryCompleted('processing')).toBe(false);
  });
});

describe('isDeliveryPending', () => {
  test('is true while the order still has to be delivered', () => {
    expect(isDeliveryPending('processing')).toBe(true);
    expect(isDeliveryPending('in-transit')).toBe(true);
  });

  test('is false for delivered and cancelled orders', () => {
    expect(isDeliveryPending('delivered')).toBe(false);
    expect(isDeliveryPending('cancelled')).toBe(false);
  });
});

describe('nextOrderStatus', () => {
  test('moves processing to in-transit', () => {
    expect(nextOrderStatus('processing')).toBe('in-transit');
  });

  test('moves in-transit to delivered', () => {
    expect(nextOrderStatus('in-transit')).toBe('delivered');
  });

  test('returns null for a delivered order', () => {
    expect(nextOrderStatus('delivered')).toBeNull();
  });

  test('returns null for a cancelled order', () => {
    expect(nextOrderStatus('cancelled')).toBeNull();
  });

  test('returns null for an unknown status', () => {
    expect(nextOrderStatus('lost')).toBeNull();
  });
});
