import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { getSavedCart, saveUserCart } from '../../src/api/cart';
import { CartProvider } from '../../src/cart/CartProvider';
import { useCart } from '../../src/cart/cartContext';

const { authState } = vi.hoisted(() => ({
  authState: { value: { user: { _id: 'u1' }, loading: false } },
}));

vi.mock('../../src/api/cart', () => ({
  getSavedCart: vi.fn(),
  mergeGuestCart: vi.fn(),
  saveUserCart: vi.fn(),
}));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

const item = { productId: 'p1', name: 'Sony', price: 10, quantityInStock: 5, quantity: 1 };

async function renderLoadedCart() {
  const view = renderHook(() => useCart(), { wrapper: CartProvider });
  await waitFor(() => expect(view.result.current.items).toHaveLength(1));
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  return view;
}

describe('CartProvider clearCart', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    authState.value = { user: { _id: 'u1' }, loading: false };
    getSavedCart.mockResolvedValue({ items: [item] });
  });

  test('resolves to true and empties the cart when the server saves it', async () => {
    saveUserCart.mockResolvedValue({ items: [] });
    const { result } = await renderLoadedCart();

    let cleared;
    await act(async () => {
      cleared = await result.current.clearCart();
    });

    expect(cleared).toBe(true);
    expect(saveUserCart).toHaveBeenCalledWith([]);
    expect(result.current.items).toEqual([]);
  });

  test('resolves to false and keeps the items when the server fails', async () => {
    saveUserCart.mockRejectedValue(new Error('Request failed'));
    const { result } = await renderLoadedCart();

    let cleared;
    await act(async () => {
      cleared = await result.current.clearCart();
    });

    expect(cleared).toBe(false);
    expect(result.current.items).toHaveLength(1);
    expect(result.current.error).toMatch(/Could not save your cart/);
  });
});