import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { addToWishlist, getWishlist, removeFromWishlist } from '../api/wishlist';
import { useAuth } from '../auth/authContext';
import { WishlistContext } from './wishlistContext';

const toItem = (product) => ({
  productId: product._id,
  name: product.name,
  price: product.price,
  imageUrl: product.imageUrl,
  quantityInStock: product.quantityInStock,
});

// Loads the wish list once after login and shares it, so every heart button and the
// wish list page agree. Only customers have a wish list on the server.
export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.role === 'customer' ? user._id || user.id : null;
  // `owner` says whose list this is, so another account never sees it
  const [list, setList] = useState({ owner: null, items: [], status: 'ready', errorMessage: '' });
  const [reloadCount, setReloadCount] = useState(0);
  // Counts saved changes, so a list that was requested before a change is requested again
  const changes = useRef(0);

  useEffect(() => {
    if (!userId) {
      setList({ owner: null, items: [], status: 'ready', errorMessage: '' });
      return undefined;
    }

    let ignore = false;
    const changesAtStart = changes.current;

    getWishlist()
      .then((items) => {
        if (ignore) return;
        if (changes.current !== changesAtStart) {
          setReloadCount((count) => count + 1);
          return;
        }
        setList({ owner: userId, items, status: 'ready', errorMessage: '' });
      })
      .catch((error) => {
        if (ignore) return;
        // Keep the items of an earlier load, if there are any
        setList((current) => ({
          owner: userId,
          items: current.owner === userId ? current.items : [],
          status: 'error',
          errorMessage: error.message,
        }));
      });

    return () => {
      ignore = true;
    };
  }, [userId, reloadCount]);

  const isCurrent = list.owner === userId;
  const items = isCurrent ? list.items : [];
  const status = isCurrent ? list.status : 'loading';
  const errorMessage = isCurrent ? list.errorMessage : '';

  // Waits for the server before the heart changes. Rejects when the server refuses the change.
  const toggle = useCallback(async (product) => {
    const saved = items.some((item) => item.productId === product._id);
    await (saved ? removeFromWishlist(product._id) : addToWishlist(product._id));
    changes.current += 1;

    setList((current) => {
      // The user logged out or changed while the request was running
      if (current.owner !== userId) return current;
      const others = current.items.filter((item) => item.productId !== product._id);
      return { ...current, items: saved ? others : [toItem(product), ...others] };
    });
  }, [items, userId]);

  const reload = useCallback(() => {
    // After an error show the loading message again; a normal refresh keeps the list visible
    setList((current) => (current.status === 'error' ? { ...current, status: 'loading' } : current));
    setReloadCount((count) => count + 1);
  }, []);

  const value = useMemo(() => ({
    items,
    status,
    errorMessage,
    isSaved: (productId) => items.some((item) => item.productId === productId),
    toggle,
    reload,
  }), [items, status, errorMessage, toggle, reload]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}
