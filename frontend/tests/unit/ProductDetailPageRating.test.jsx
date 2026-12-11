import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { getProductById } from '../../src/api/products';
import ProductDetailPage from '../../src/pages/ProductDetailPage';

vi.mock('../../src/api/products', () => ({
  getProductById: vi.fn(),
}));

vi.mock('../../src/components/ProductReviews', () => ({
  default: () => null,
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

describe('ProductDetailPage rating summary', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test('shows the average rating and the number of ratings', async () => {
    getProductById.mockResolvedValue({
      ...product,
      averageRating: 4.5,
      ratingCount: 12,
    });

    renderPage();

    expect(await screen.findByText('4.5 (12 ratings)')).toBeInTheDocument();
  });

  test('shows a message when the product has no ratings', async () => {
    getProductById.mockResolvedValue({
      ...product,
      averageRating: null,
      ratingCount: 0,
    });

    renderPage();

    expect(await screen.findByText('No ratings yet')).toBeInTheDocument();
  });
});