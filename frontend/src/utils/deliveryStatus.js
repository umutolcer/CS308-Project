// Order statuses in the order they happen. Together with CANCELLED they must match
// ORDER_STATUSES in backend/src/models/Order.js. Used by the delivery list of the product manager.
export const ORDER_STATUSES = ['processing', 'in-transit', 'delivered'];

// A customer can cancel an order while it is processing; it is never delivered after that
const CANCELLED = 'cancelled';

const STATUS_LABELS = {
  processing: 'Processing',
  'in-transit': 'In transit',
  delivered: 'Delivered',
  [CANCELLED]: 'Cancelled',
};

export function isOrderStatus(value) {
  return value === CANCELLED || ORDER_STATUSES.includes(value);
}

// "in-transit" -> "In transit"; an unknown value is shown as it is
export function orderStatusLabel(status) {
  return STATUS_LABELS[status] ?? String(status);
}

// A delivery is completed once the order has been delivered
export function isDeliveryCompleted(status) {
  return status === 'delivered';
}

// Still has to be delivered: not delivered yet and not cancelled
export function isDeliveryPending(status) {
  return nextOrderStatus(status) !== null;
}

// The status an order moves to next, or null when it is already delivered or cancelled
export function nextOrderStatus(status) {
  const index = ORDER_STATUSES.indexOf(status);
  if (index === -1 || index === ORDER_STATUSES.length - 1) return null;
  return ORDER_STATUSES[index + 1];
}
