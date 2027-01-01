import { createContext, useContext } from 'react';

// The default is an empty wish list, so components such as ProductCard
// also render in tests that have no WishlistProvider
export const WishlistContext = createContext({
  items: [],
  status: 'ready', // 'loading' | 'error' | 'ready'
  errorMessage: '',
  isSaved: () => false,
  toggle: async () => {},
  reload: () => {},
});

export function useWishlist() {
  return useContext(WishlistContext);
}
