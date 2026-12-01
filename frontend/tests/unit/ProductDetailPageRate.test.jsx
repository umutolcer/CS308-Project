import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { getProductById } from '../../src/api/products';
import { getComments, getReviewEligibility, submitRating } from '../../src/api/reviews';
import ProductDetailPage from '../../src/pages/ProductDetailPage';

const { authState } = vi.hoisted(() => ({ authState: { value: { user: null } } }));

vi.mock('../../src/api/products', () => ({
  getProductById: vi.fn(),
}));

vi.mock('../../src/api/reviews', () => ({
  getReviewEligibility: vi.fn(),
  submitRating: vi.fn(),
  getComments: vi.fn(),
  submitComment: vi.fn(),
}));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

const product = {
  _id: 'abc',
  name: 'Sony WH-1000XM5',
  description: 'Wireless noise-cancelling headphones.',
  price: 14999,
  category: { _id: 'c1', name: 'Headphones' },
  model: 'WH-1000XM5',
  serialNumber: 'SN-0001',
  warrantyStatus: true,
  distributorInfo: 'Sony Turkey',
  quantityInStock: 5,
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/products/abc']}>
      <Routes>
        <Route path="/products/:id" element={<ProductDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProductDetailPage rating', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authState.value = { user: null };
    getComments.mockResolvedValue([]);
  });

  test('a guest does not see the stars', async () => {
    getProductById.mockResolvedValue({ ...product, averageRating: 4, ratingCount: 1 });
    renderPage();

    await screen.findByText('4.0 (1 rating)');

    expect(screen.queryByRole('button', { name: 'Rate 5 stars' })).not.toBeInTheDocument();
  });

  test('after rating, the average and the count are refreshed', async () => {
    authState.value = { user: { name: 'Ada' } };
    getReviewEligibility.mockResolvedValue({ canRate: true, canComment: false });
    submitRating.mockResolvedValue({});
    getProductById
      .mockResolvedValueOnce({ ...product, averageRating: 4, ratingCount: 1 })
      .mockResolvedValueOnce({ ...product, averageRating: 4.5, ratingCount: 2 });
    renderPage();

    expect(await screen.findByText('4.0 (1 rating)')).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Rate 5 stars' }));

    expect(submitRating).toHaveBeenCalledWith('abc', 5);
    expect(await screen.findByText('4.5 (2 ratings)')).toBeInTheDocument();
  });
});