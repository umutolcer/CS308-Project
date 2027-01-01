import { useState } from 'react';

import { cancelOrder } from '../api/orders';
import { canCancel } from '../utils/orderStatus';

// Cancel button of one order. It asks for a confirmation first, because a cancelled
// order cannot be brought back.
// onCancelled(orderId): the order is cancelled now.
// onOutdated(): the order changed on the server, so the shown status is old.
export default function CancelOrder({ order, onCancelled, onOutdated }) {
  const [step, setStep] = useState('idle'); // 'idle' | 'confirming' | 'cancelling' | 'done'
  const [errorMessage, setErrorMessage] = useState('');

  async function handleConfirm() {
    setStep('cancelling');
    setErrorMessage('');
    try {
      await cancelOrder(order._id);
      setStep('done');
      onCancelled(order._id);
    } catch (error) {
      setStep('idle');
      if (error.status === 409) {
        // For example, the product manager shipped the order while this page was open
        setErrorMessage('This order can no longer be cancelled.');
        onOutdated();
      } else {
        setErrorMessage(`Could not cancel the order: ${error.message}`);
      }
    }
  }

  const cancellable = canCancel(order.status);
  if (!cancellable && !errorMessage && step !== 'done') return null;

  return (
    <div className="order-cancel">
      {errorMessage && (
        <p role="alert" className="field-error">
          {errorMessage}
        </p>
      )}
      {step === 'done' && <p role="status">Your order was cancelled.</p>}

      {cancellable && step === 'idle' && (
        <button
          type="button"
          className="button order-cancel-danger"
          onClick={() => {
            setErrorMessage('');
            setStep('confirming');
          }}
        >
          Cancel order
        </button>
      )}

      {cancellable && (step === 'confirming' || step === 'cancelling') && (
        <>
          <p>Cancel this order? This cannot be undone.</p>
          <button
            type="button"
            className="button order-cancel-danger"
            disabled={step === 'cancelling'}
            onClick={handleConfirm}
          >
            {step === 'cancelling' ? 'Cancelling…' : 'Yes, cancel order'}
          </button>
          <button
            type="button"
            className="button"
            disabled={step === 'cancelling'}
            onClick={() => setStep('idle')}
          >
            Keep order
          </button>
        </>
      )}
    </div>
  );
}
