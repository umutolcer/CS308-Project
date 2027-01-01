import { Link, useLocation } from 'react-router';

import InvoiceViewer from '../components/InvoiceViewer';
import { formatPrice } from '../utils/formatPrice';

export default function OrderConfirmationPage() {
  const { state } = useLocation();
  const order = state?.order;
  const cartCleared = state?.cartCleared !== false;

  if (!order) {
    return (
      <section className="status-message status-empty">
        <h1>Order confirmation</h1>
        <p>We couldn't find an order to show.</p>
        <Link to="/" className="button">
          Back to home
        </Link>
      </section>
    );
  }

  return (
    <>
      <section className="confirmation">
        <h1>Thank you for your order</h1>
        <p>Your payment was confirmed.</p>
        <p>
          Order number: <strong>{order._id}</strong>
        </p>
        {typeof order.totalPrice === 'number' && (
          <p>
            Total paid: <strong>{formatPrice(order.totalPrice)}</strong>
          </p>
        )}
        {!cartCleared && (
          <p className="field-error" role="alert">
            Your order was placed, but we could not empty your cart. Check your cart before ordering
            again.
          </p>
        )}
        <Link to="/" className="button">
          Continue shopping
        </Link>
      </section>
      {/* The invoice is shown right after payment; the same PDF is also emailed */}
      <InvoiceViewer orderId={order._id} />
    </>
  );
}