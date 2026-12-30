import { useEffect, useState } from 'react';

import { getCategories } from '../api/categories';
import { createProduct, deleteProduct, getProducts, updateProductStock } from '../api/products';
import ProductForm from '../components/ProductForm';
import { formatPrice } from '../utils/formatPrice';
import { validateStock } from '../utils/productValidators';

const byName = (a, b) => a.name.localeCompare(b.name) || a._id.localeCompare(b._id);

function StockEditor({ product, onSave }) {
  // null until the field is edited, so the field follows the saved stock
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const value = draft ?? String(product.quantityInStock);
  const changed = value.trim() !== String(product.quantityInStock);

  async function handleSubmit(event) {
    event.preventDefault();
    const problem = validateStock(value);
    setError(problem);
    if (problem) return;

    setSaving(true);
    try {
      await onSave(product, Number(value));
      setDraft(null);
    } catch (err) {
      setError(`Could not save: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="stock-form" onSubmit={handleSubmit} noValidate>
      <input
        type="text"
        inputMode="numeric"
        value={value}
        disabled={saving}
        onChange={(event) => {
          setDraft(event.target.value);
          setError('');
        }}
        aria-label={`Stock of ${product.name}`}
        aria-invalid={Boolean(error)}
      />
      <button
        type="submit"
        className="button"
        disabled={saving || !changed}
        aria-label={`Save the stock of ${product.name}`}
      >
        {saving ? 'Saving…' : 'Save'}
      </button>
      {error && <p role="alert" className="status-error product-row-error">{error}</p>}
    </form>
  );
}

function RemoveProduct({ product, onRemove }) {
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');

  async function handleRemove() {
    setRemoving(true);
    setError('');
    try {
      // The row leaves the table when this works
      await onRemove(product);
    } catch (err) {
      setError(`Could not remove: ${err.message}`);
      setRemoving(false);
      setConfirming(false);
    }
  }

  return (
    <>
      {confirming ? (
        <div className="product-remove">
          <span>Remove this product?</span>
          <button
            type="button"
            className="button button-reject"
            disabled={removing}
            onClick={handleRemove}
            aria-label={`Confirm removing ${product.name}`}
          >
            {removing ? 'Removing…' : 'Yes, remove'}
          </button>
          <button type="button" className="button" disabled={removing} onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="button button-reject"
          onClick={() => {
            setError('');
            setConfirming(true);
          }}
          aria-label={`Remove ${product.name}`}
        >
          Remove
        </button>
      )}
      {error && <p role="alert" className="status-error product-row-error">{error}</p>}
    </>
  );
}

export default function ProductManagementPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    // Ignore a late answer after the page was left
    let ignore = false;

    Promise.all([getProducts(), getCategories()])
      .then(([productList, categoryList]) => {
        if (ignore) return;
        setProducts([...productList].sort(byName));
        setCategories(categoryList);
        setStatus('ready');
      })
      .catch((err) => {
        if (ignore) return;
        setErrorMessage(err.message);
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

  async function handleCreate(newProduct) {
    setNotice('');
    const created = await createProduct(newProduct);
    // The answer may hold only the id of the category, and the table shows its name
    const category = categories.find((item) => item._id === newProduct.category);
    setProducts((current) => [...current, { ...created, category }].sort(byName));
    setFormOpen(false);
    setNotice(`"${created.name}" was added.`);
  }

  async function handleSaveStock(product, quantityInStock) {
    setNotice('');
    await updateProductStock(product._id, quantityInStock);
    setProducts((current) => current.map((item) => (
      item._id === product._id ? { ...item, quantityInStock } : item
    )));
    setNotice(`The stock of "${product.name}" is now ${quantityInStock}.`);
  }

  async function handleRemove(product) {
    setNotice('');
    await deleteProduct(product._id);
    setProducts((current) => current.filter((item) => item._id !== product._id));
    setNotice(`"${product.name}" was removed.`);
  }

  return (
    <section className="product-management">
      <div className="page-header">
        <h1>Products</h1>
        <p>Add and remove products and change their stock.</p>
      </div>

      {notice && <p role="status" className="status-message">{notice}</p>}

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

      {status === 'ready' && (
        <>
          {formOpen ? (
            <ProductForm
              categories={categories}
              onCreate={handleCreate}
              onCancel={() => setFormOpen(false)}
            />
          ) : (
            <button
              type="button"
              className="button product-add"
              onClick={() => {
                setNotice('');
                setFormOpen(true);
              }}
            >
              Add a product
            </button>
          )}

          {products.length === 0 ? (
            <p className="status-message">There are no products yet.</p>
          ) : (
            <div className="table-wrapper">
              <table className="delivery-table product-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Serial number</th>
                    <th scope="col">Category</th>
                    <th scope="col">Price</th>
                    <th scope="col">Stock</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product._id}>
                      <th scope="row">
                        {product.name}
                        <span className="product-table-model">{product.model}</span>
                      </th>
                      <td>{product.serialNumber}</td>
                      <td>{product.category?.name ?? '—'}</td>
                      <td>{formatPrice(product.price)}</td>
                      <td><StockEditor product={product} onSave={handleSaveStock} /></td>
                      <td><RemoveProduct product={product} onRemove={handleRemove} /></td>
                    </tr>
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
