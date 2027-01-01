// Order statuses used by the backend Order model, with the label shown to customers
const STATUS_LABELS = {
  processing: 'Processing',
  'in-transit': 'In transit',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

export function getStatusLabel(status) {
  return STATUS_LABELS[status] ?? 'Unknown';
}

// Once an order is on its way it can no longer be cancelled. The backend checks this again.
export function canCancel(status) {
  return status === 'processing';
}
