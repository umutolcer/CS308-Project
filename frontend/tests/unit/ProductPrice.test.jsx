import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import ProductPrice from '../../src/components/ProductPrice';

test('a normal product shows one price', () => {
  const { container } = render(<ProductPrice product={{ price: 1000 }} />);

  expect(container).toHaveTextContent('₺1.000,00');
  expect(container.querySelector('s')).toBeNull();
});

test('a discounted product shows the old price crossed out, the new price and the rate', () => {
  const { container } = render(
    <ProductPrice product={{ price: 800, listPrice: 1000, discountRate: 20 }} />,
  );

  expect(container.querySelector('s')).toHaveTextContent('Old price: ₺1.000,00');
  expect(container).toHaveTextContent('₺800,00');
  expect(screen.getByText('-20%')).toBeInTheDocument();
});

test('after the discount ended only the normal price is left', () => {
  const { container } = render(
    <ProductPrice product={{ price: 1000, listPrice: 1000, discountRate: 0 }} />,
  );

  expect(container.querySelector('s')).toBeNull();
});
