import { useEffect, useRef, useState } from 'react';

import { getDeliveries, updateOrderStatus } from '../api/deliveries';
import { formatPrice } from '../utils/formatPrice';
import { isDeliveryCompleted, isDeliveryPending, nextOrderStatus, orderStatusLabel } from '../utils/deliveryStatus';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Not completed' },
  { value: 'completed', label: 'Completed' },
];

function matchesFilter(delivery, filter) {
  if (filter === 'pending') return isDeliveryPending(delivery.status);
  if (filter === 'completed') return isDeliveryCompleted(delivery.status);
  return true;
}

function DeliveryRow({ delivery, saving, error, onAdvance }) {
  const next = nextOrderStatus(delivery.status);
  const completed = isDeliveryCompleted(delivery.status);

  return (
    <tr>
      <td className="delivery-id">{delivery.deliveryId}</td>
      <td className="delivery-id">{delivery.customerId}</td>
      <td className="delivery-id">
        {delivery.productId}
        {delivery.productName && <span className="delivery-product-name">{delivery.productName}</span>}
      </td>
      <td>{delivery.quantity}</td>
      <td>{formatPrice(delivery.totalPrice)}</td>
      <td>{delivery.deliveryAddress}</td>
      <td>
        <span className={`delivery-status delivery-status-${delivery.status}`}>
          {orderStatusLabel(delivery.status)}
        </span>
      </td>
      <td>{completed ? 'Yes' : 'No'}</td>
      <td>
        {next && (
          <button
            type="button"
            className="button delivery-action"
            disabled={saving}
            onClick={() => onAdvance(delivery.orderId, next)}
            aria-label={`Mark delivery ${delivery.deliveryId} as ${orderStatusLabel(next)}`}
          >
            {saving ? 'Saving…' : `Mark as ${orderStatusLabel(next)}`}
          </button>
        )}
        {error && <p role="alert" className="status-error delivery-error">{error}</p>}
      </td>
    </tr>
  );
}

export default function DeliveryListPage() {
  const [deliveries, setDeliveries] = useState([]);
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const [filter, setFilter] = useState('all');
  // Keyed by order id: one status change updates every product of that order
  const [savingOrders, setSavingOrders] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [notice, setNotice] = useState('');
  // Orders with a status change on its way, and how many changes each order got here.
  // A reload must not put back a status older than one this page has already saved.
  const updating = useRef(new Set());
  const changes = useRef(new Map());
  // Only the newest list request may change the table
  const lastRequest = useRef(0);

  useEffect(() => {
    const request = ++lastRequest.current;

    getDeliveries()
      .then((list) => {
        if (request !== lastRequest.current) return;
        setDeliveries(list);
        setStatus('ready');
      })
      .catch((err) => {
        if (request !== lastRequest.current) return;
        setErrorMessage(err.message);
        setStatus('error');
      });

    // Leaving the page makes every answer still on its way out of date
    return () => {
      lastRequest.current += 1;
    };
  }, [reloadCount]);

  // After a conflict: load the real statuses again without hiding the table
  async function refresh(orderId) {
    const request = ++lastRequest.current;
    const changesBefore = new Map(changes.current);
    // The answer may be older than a change saved while it was on its way
    const keepCurrent = (id) => updating.current.has(id) || changes.current.get(id) !== changesBefore.get(id);
    try {
      const list = await getDeliveries();
      if (request !== lastRequest.current) return;
      setDeliveries((current) => list.map((row) => (
        keepCurrent(row.orderId)
          ? current.find((old) => old.deliveryId === row.deliveryId) ?? row
          : row
      )));
      setRowErrors((current) => ({ ...current, [orderId]: '' }));
      setNotice('Another product manager changed this order first. The list now shows its current status.');
    } catch (err) {
      if (request !== lastRequest.current) return;
      setRowErrors((current) => ({ ...current, [orderId]: `Could not reload the list: ${err.message}` }));
    }
  }

  function handleRetry() {
    setStatus('loading');
    setReloadCount((count) => count + 1);
  }

  async function handleAdvance(orderId, newStatus) {
    updating.current.add(orderId);
    setSavingOrders((current) => ({ ...current, [orderId]: true }));
    setRowErrors((current) => ({ ...current, [orderId]: '' }));
    setNotice('');
    let conflict = false;

    try {
      await updateOrderStatus(orderId, newStatus);
      changes.current.set(orderId, (changes.current.get(orderId) ?? 0) + 1);
      setDeliveries((current) => current.map((delivery) => (
        delivery.orderId === orderId ? { ...delivery, status: newStatus } : delivery
      )));
    } catch (err) {
      setRowErrors((current) => ({ ...current, [orderId]: `Could not update: ${err.message}` }));
      // 409: another product manager changed this order first, so show its real status
      conflict = err.status === 409;
    } finally {
      updating.current.delete(orderId);
      setSavingOrders((current) => ({ ...current, [orderId]: false }));
    }

    if (conflict) await refresh(orderId);
  }

  const visibleDeliveries = deliveries.filter((delivery) => matchesFilter(delivery, filter));
  const pendingCount = deliveries.filter((delivery) => isDeliveryPending(delivery.status)).length;

  return (
    <section className="deliveries">
      <div className="page-header">
        <h1>Deliveries</h1>
        <p>Products to deliver and their delivery addresses. Update an order as it moves.</p>
      </div>

      {notice && <p role="status" className="status-message">{notice}</p>}

      {status === 'loading' && (
        <p role="status" className="status-message">
          <span className="spinner" aria-hidden="true" />
          Loading deliveries…
        </p>
      )}

      {status === 'error' && (
        <div role="alert" className="status-message status-error">
          <p>Could not load deliveries: {errorMessage}</p>
          <button type="button" className="button" onClick={handleRetry}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && deliveries.length === 0 && (
        <p className="status-message status-empty">There are no deliveries yet.</p>
      )}

      {status === 'ready' && deliveries.length > 0 && (
        <>
          <div className="product-toolbar">
            <div className="category-filter" role="group" aria-label="Filter deliveries">
              {FILTERS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  className="category-filter-button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="delivery-summary">
              {pendingCount} of {deliveries.length} deliveries not completed
            </p>
          </div>

          {visibleDeliveries.length === 0 ? (
            <p className="status-message status-empty">No deliveries match this filter.</p>
          ) : (
            <div className="table-wrapper">
              <table className="delivery-table">
                <thead>
                  <tr>
                    <th scope="col">Delivery ID</th>
                    <th scope="col">Customer ID</th>
                    <th scope="col">Product ID</th>
                    <th scope="col">Quantity</th>
                    <th scope="col">Total price</th>
                    <th scope="col">Delivery address</th>
                    <th scope="col">Status</th>
                    <th scope="col">Completed</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleDeliveries.map((delivery) => (
                    <DeliveryRow
                      key={delivery.deliveryId}
                      delivery={delivery}
                      saving={Boolean(savingOrders[delivery.orderId])}
                      error={rowErrors[delivery.orderId]}
                      onAdvance={handleAdvance}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
