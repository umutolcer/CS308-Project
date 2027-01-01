import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { useAuth } from '../auth/authContext';
import { canShop } from '../utils/roles';
import { useWishlist } from '../wishlist/wishlistContext';

// Heart button on product cards and the product detail page
export default function WishlistButton({ product }) {
  const { user, loading } = useAuth();
  const { status, isSaved, toggle } = useWishlist();
  const navigate = useNavigate();
  const location = useLocation();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Staff accounts have no wish list
  if (!canShop(user)) return null;

  const saved = isSaved(product._id);

  async function handleClick() {
    // Guests log in first and then come back to this page
    if (!user) {
      navigate('/login', { state: { from: location } });
      return;
    }

    setSaving(true);
    setError('');
    try {
      await toggle(product);
    } catch (err) {
      setError(`Could not update your wish list: ${err.message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="wishlist-toggle">
      <button
        type="button"
        className="wishlist-button"
        // The name stays the same; aria-pressed tells screen readers whether it is saved
        aria-label={`Wish list: ${product.name}`}
        aria-pressed={saved}
        title={saved ? 'Remove from wish list' : 'Add to wish list'}
        disabled={loading || saving || status === 'loading'}
        onClick={handleClick}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 21C5 15.5 2.5 12 2.5 8.5A5 5 0 0 1 12 6.5a5 5 0 0 1 9.5 2C21.5 12 19 15.5 12 21Z" />
        </svg>
      </button>
      {error && <p role="alert" className="wishlist-error">{error}</p>}
    </div>
  );
}
