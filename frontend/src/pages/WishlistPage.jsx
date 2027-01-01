import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

import ProductGrid from '../components/ProductGrid';
import { useWishlist } from '../wishlist/wishlistContext';

// The route only lets customers in; guests are sent to the login page (App.jsx)
export default function WishlistPage() {
  const { items, status, errorMessage, reload } = useWishlist();
  // A list that was loaded earlier may have old prices and stock, so refresh it once on opening
  const needsRefresh = useRef(status !== 'loading');

  useEffect(() => {
    if (!needsRefresh.current) return;
    needsRefresh.current = false;
    reload();
  }, [reload]);

  // The heart on each card removes the product from this page
  const products = items.map(({ productId, ...item }) => ({ _id: productId, ...item }));

  return (
    <section>
      <h1>Wish list</h1>

      {status === 'loading' && (
        <p role="status" className="status-message">
          <span className="spinner" aria-hidden="true" />
          Loading your wish list…
        </p>
      )}

      {status === 'error' && (
        <div role="alert" className="status-message status-error">
          <p>Could not load your wish list: {errorMessage}</p>
          <button type="button" className="button" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      {status === 'ready' && products.length === 0 && (
        <div className="status-message">
          <p>Your wish list is empty. Click the heart on a product to save it.</p>
          <Link to="/" className="button">
            Browse products
          </Link>
        </div>
      )}

      {products.length > 0 && <ProductGrid products={products} />}
    </section>
  );
}
