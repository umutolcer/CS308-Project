import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { getProductById } from '../api/products';
import placeholderImage from '../assets/product-placeholder.svg';
import { formatPrice } from '../utils/formatPrice';
import RatingSummary from '../components/RatingSummary';
import ProductReviews from '../components/ProductReviews';
import WishlistButton from '../components/WishlistButton';
import { useCart } from '../cart/cartContext';
import { isLowStock, stockLabel } from '../utils/stockLabel';

// Label and value of each extra property; properties without a value are not shown
const DETAILS = [
  ['Category', (p) => p.category?.name],
  ['Model', (p) => p.model],
  ['Serial number', (p) => p.serialNumber],
  // warrantyStatus is a boolean: false must show "No", not disappear
  ['Warranty', (p) => (typeof p.warrantyStatus === 'boolean' ? (p.warrantyStatus ? 'Yes' : 'No') : null)],
  ['Distributor', (p) => p.distributorInfo],
];

export default function ProductDetailPage() {
  const { id } = useParams();
  const { addItem, getQuantity } = useCart();
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  // Seed images come from an external service, so fall back if one fails to load
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    setImageFailed(false);

    getProductById(id)
      .then((product) => {
        if (!cancelled) setState({ status: 'success', product });
      })
      .catch((err) => {
        if (cancelled) return;
        // 404 = unknown id; 400 = malformed id that the backend rejects
        if (err.status === 404 || err.status === 400) {
          setState({ status: 'notfound' });
        } else {
          setState({ status: 'error', message: err.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  if (state.status === 'loading') {
    return (
      <div className="status-message" role="status">
        <span className="spinner" aria-hidden="true" />
        <p>Loading product...</p>
      </div>
    );
  }

  if (state.status === 'notfound') {
    return (
      <section className="status-message not-found">
        <h1>Product not found</h1>
        <p>We couldn't find the product you are looking for.</p>
        <Link to="/" className="button">
          Back to home
        </Link>
      </section>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="status-message status-error" role="alert">
        <p>{state.message}</p>
        <button type="button" className="button" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
      </div>
    );
  }

  const { product } = state;
  const outOfStock = product.quantityInStock <= 0;
  const quantityInCart = getQuantity(product._id);
  const canAdd = !outOfStock && quantityInCart < product.quantityInStock;
  const imageSrc = product.imageUrl && !imageFailed ? product.imageUrl : placeholderImage;
  const details = DETAILS.map(([label, read]) => [label, read(product)]).filter(
    ([, value]) => value,
  );

  // After a rating, reload the product so the average and count are up to date (no loading screen)
  const refreshProduct = () =>
    getProductById(id)
      .then((fresh) => setState({ status: 'success', product: fresh }))
      .catch(() => { });

  return (
    <article>
      <Link to="/" className="back-link">
        ← Back to products
      </Link>

      <div className="product-detail">
        <img
          className="product-detail-image"
          src={imageSrc}
          alt={product.name}
          onError={() => setImageFailed(true)}
        />

        <div className="product-detail-info">
          <h1>{product.name}</h1>
          <p className="product-detail-price">{formatPrice(product.price)}</p>
          <RatingSummary average={product.averageRating} count={product.ratingCount} />

          {product.description && (
            <p className="product-detail-description">{product.description}</p>
          )}

          {outOfStock ? (
            <p className="stock-status">
              <span className="badge badge-out">Out of stock</span>
            </p>
          ) : (
            <p className={isLowStock(product.quantityInStock) ? 'stock-status stock-status-low' : 'stock-status'}>
              {stockLabel(product.quantityInStock)}
            </p>
          )}

          <div className="product-detail-actions">
            <button
              type="button"
              className="button"
              disabled={!canAdd}
              onClick={() => addItem(product)}
            >
              Add to cart
            </button>
            {quantityInCart > 0 && (
              <span className="product-detail-in-cart">{quantityInCart} in cart</span>
            )}
            <WishlistButton product={product} />
          </div>

          <dl className="product-detail-list">
            {details.map(([label, value]) => (
              <div key={label} className="product-detail-row">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <ProductReviews
        productId={product._id}
        productName={product.name}
        onRated={refreshProduct}
      />
    </article>
  );
}