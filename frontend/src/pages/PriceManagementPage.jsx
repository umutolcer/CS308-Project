import { useEffect, useState } from 'react';

import { applyDiscount, getPricedProducts, setProductPrice } from '../api/prices';
import {
  discountedPrice,
  getListPrice,
  isDiscounted,
  MAX_DISCOUNT,
  MAX_PRODUCTS,
  parsePrice,
  parseRate,
} from '../utils/discount';
import { formatPrice } from '../utils/formatPrice';

const countProducts = (count) => `${count} product${count === 1 ? '' : 's'}`;

function PriceEditor({ product, disabled, onSave }) {
  const listPrice = getListPrice(product);
  // null until the field is edited, so the field follows the saved price
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const value = draft ?? String(listPrice);

  async function handleSubmit(event) {
    event.preventDefault();
    const price = parsePrice(value);
    if (price === null) {
      setError('Enter a price like 1200 or 1200.50');
      return;
    }

    setError('');
    try {
      await onSave(product, price);
      setDraft(null);
    } catch (err) {
      setError(`Could not save: ${err.message}`);
    }
  }

  return (
    <form className="price-form" onSubmit={handleSubmit} noValidate>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        disabled={disabled}
        aria-label={`Price of ${product.name}`}
        aria-invalid={Boolean(error)}
        onChange={(event) => {
          setDraft(event.target.value);
          setError('');
        }}
      />
      <button
        type="submit"
        className="button"
        disabled={disabled || value.trim() === String(listPrice)}
        aria-label={`Save the price of ${product.name}`}
      >
        Save
      </button>
      {error && <p role="alert" className="status-error">{error}</p>}
    </form>
  );
}

// For sales managers: change a price, or start and end a discount for the selected products
export default function PriceManagementPage() {
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState('loading'); // 'loading' | 'error' | 'ready'
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const [selectedIds, setSelectedIds] = useState([]);
  const [rateText, setRateText] = useState('');
  // One request at a time, so two changes cannot overwrite each other
  const [saving, setSaving] = useState(false);
  const [discountError, setDiscountError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    // Ignore a response that arrives after the page was left
    let ignore = false;

    getPricedProducts()
      .then((data) => {
        if (ignore) return;
        setProducts([...data].sort((a, b) => a.name.localeCompare(b.name)));
        setStatus('ready');
      })
      .catch((error) => {
        if (ignore) return;
        setErrorMessage(error.message);
        setStatus('error');
      });

    return () => {
      ignore = true;
    };
  }, [reloadCount]);

  function handleRetry() {
    setStatus('loading');
    setReloadCount((count) => count + 1);
  }

  const rate = parseRate(rateText);
  const selected = products.filter((product) => selectedIds.includes(product._id));
  const selectedDiscounted = selected.filter(isDiscounted);
  const allSelected = products.length > 0 && selected.length === products.length;
  const tooMany = selected.length > MAX_PRODUCTS;

  function toggleProduct(id) {
    setSelectedIds((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
  }

  // The server answers with the new prices; the other fields of each product stay as they are
  function showNewPrices(changed) {
    const byId = new Map(changed.map((product) => [product._id, product]));
    setProducts((current) => current.map((product) => ({ ...product, ...byId.get(product._id) })));
  }

  async function handleSavePrice(product, price) {
    setSaving(true);
    setNotice('');
    try {
      const changed = await setProductPrice(product._id, price);
      showNewPrices([changed]);
      setNotice(`The price of "${product.name}" is now ${formatPrice(changed.price)}.`);
    } finally {
      setSaving(false);
    }
  }

  async function saveDiscount(targets, newRate) {
    setSaving(true);
    setNotice('');
    setDiscountError('');
    try {
      const result = await applyDiscount(targets.map((product) => product._id), newRate);
      showNewPrices(result.products);
      setSelectedIds([]);
      setRateText('');
      setNotice(
        newRate === 0
          ? `The discount ended for ${countProducts(targets.length)}.`
          : `${newRate}% discount started for ${countProducts(targets.length)}. ` +
            `Customers emailed about their wish list: ${result.notified}.`,
      );
    } catch (error) {
      setDiscountError(`Could not save the discount: ${error.message}`);
    } finally {
      setSaving(false);
    }
  }

  function handleStartDiscount(event) {
    event.preventDefault();
    if (rate === null) {
      setDiscountError(`Enter a discount above 0 and up to ${MAX_DISCOUNT} percent`);
      return;
    }
    saveDiscount(selected, rate);
  }

  return (
    <section>
      <div className="page-header">
        <h1>Prices &amp; discounts</h1>
        <p>Change a price, or select products and give them a discount.</p>
      </div>

      {status === 'loading' && (
        <p role="status" className="status-message">
          <span className="spinner" aria-hidden="true" />
          Loading products…
        </p>
      )}

      {status === 'error' && (
        <div role="alert" className="status-message status-error">
          <p>Could not load products: {errorMessage}</p>
          <button type="button" className="button" onClick={handleRetry}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && products.length === 0 && (
        <p className="status-message">There are no products yet.</p>
      )}

      {status === 'ready' && products.length > 0 && (
        <>
          <form className="discount-form" onSubmit={handleStartDiscount} noValidate>
            <label htmlFor="discount-rate">Discount (%)</label>
            <input
              id="discount-rate"
              type="text"
              inputMode="decimal"
              value={rateText}
              disabled={saving}
              onChange={(event) => {
                setRateText(event.target.value);
                setDiscountError('');
              }}
            />
            <button type="submit" className="button" disabled={saving || selected.length === 0 || tooMany}>
              Start discount
            </button>
            <button
              type="button"
              className="button"
              disabled={saving || selectedDiscounted.length === 0 || tooMany}
              onClick={() => saveDiscount(selectedDiscounted, 0)}
            >
              End discount
            </button>
            <p>
              {tooMany
                ? `Select at most ${MAX_PRODUCTS} products at once.`
                : `${countProducts(selected.length)} selected. Check the new prices in the table before you start the discount.`}
            </p>
            {discountError && <p role="alert" className="status-error">{discountError}</p>}
            {notice && <p role="status">{notice}</p>}
          </form>

          <div className="table-wrapper">
            <table className="delivery-table">
              <thead>
                <tr>
                  <th scope="col">
                    <input
                      type="checkbox"
                      aria-label="Select all products"
                      checked={allSelected}
                      disabled={saving}
                      onChange={() => setSelectedIds(allSelected ? [] : products.map((product) => product._id))}
                    />
                  </th>
                  <th scope="col">Product</th>
                  <th scope="col">Price before discount (₺)</th>
                  <th scope="col">Discount</th>
                  <th scope="col">Customers pay</th>
                  <th scope="col">New price</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product._id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Select ${product.name}`}
                        checked={selectedIds.includes(product._id)}
                        disabled={saving}
                        onChange={() => toggleProduct(product._id)}
                      />
                    </td>
                    <td>{product.name}</td>
                    <td><PriceEditor product={product} disabled={saving} onSave={handleSavePrice} /></td>
                    <td>{isDiscounted(product) ? `${product.discountRate}%` : '—'}</td>
                    <td>{formatPrice(product.price)}</td>
                    <td>
                      {rate !== null && selectedIds.includes(product._id)
                        ? <strong>{formatPrice(discountedPrice(getListPrice(product), rate))}</strong>
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
