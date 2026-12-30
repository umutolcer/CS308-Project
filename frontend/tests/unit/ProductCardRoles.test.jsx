import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, test } from 'vitest';

import { AuthContext } from '../../src/auth/authContext';
import ProductCard from '../../src/components/ProductCard';

const product = { _id: 'p1', name: 'MacBook Air', price: 44999, quantityInStock: 12 };

function renderCardFor(user) {
  return render(
    <AuthContext.Provider value={{ user, loading: false }}>
      <MemoryRouter>
        <ProductCard product={product} />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

test.each([
  ['a guest', null],
  ['a customer', { role: 'customer' }],
])('%s sees Add to cart', (_name, user) => {
  renderCardFor(user);

  expect(screen.getByRole('button', { name: 'Add to cart' })).toBeInTheDocument();
});

test.each(['product_manager', 'sales_manager', 'support_agent'])('a %s sees the product without Add to cart', (role) => {
  renderCardFor({ role });

  expect(screen.getByRole('heading', { name: 'MacBook Air' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Add to cart' })).not.toBeInTheDocument();
});
