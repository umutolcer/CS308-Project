import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { submitRating } from '../../src/api/reviews';
import ProductReviews from '../../src/components/ProductReviews';

const { authState } = vi.hoisted(() => ({ authState: { value: { user: null } } }));

vi.mock('../../src/api/reviews', () => ({
  submitRating: vi.fn(),
}));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

const customer = { user: { name: 'Ada', role: 'customer' } };
let onRated;

function renderReviews() {
  return render(
    <ProductReviews productId="abc" productName="Sony WH-1000XM5" onRated={onRated} />,
  );
}

describe('ProductReviews rating', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authState.value = { user: null };
    onRated = vi.fn();
  });

  test('a guest sees nothing', () => {
    const { container } = renderReviews();

    expect(container).toBeEmptyDOMElement();
  });

  test('a user who is not a customer sees no stars', () => {
    authState.value = { user: { name: 'Pat', role: 'product_manager' } };
    const { container } = renderReviews();

    expect(container).toBeEmptyDOMElement();
  });

  test('a customer sees five clickable stars', () => {
    authState.value = customer;
    renderReviews();

    expect(screen.getAllByRole('button', { name: /^Rate \d stars?$/ })).toHaveLength(5);
  });

  test('clicking a star sends the rating, thanks the customer and asks for a refresh', async () => {
    authState.value = customer;
    submitRating.mockResolvedValue({});
    renderReviews();

    await userEvent.click(screen.getByRole('button', { name: 'Rate 4 stars' }));

    expect(submitRating).toHaveBeenCalledWith('abc', 4);
    expect(await screen.findByText('Thanks! You rated this product 4 out of 5.')).toBeInTheDocument();
    expect(onRated).toHaveBeenCalledTimes(1);
  });

  test('a rating refused by the backend shows its message and does not refresh', async () => {
    authState.value = customer;
    submitRating.mockRejectedValue(new Error('You can only rate products you received'));
    renderReviews();

    await userEvent.click(screen.getByRole('button', { name: 'Rate 2 stars' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You can only rate products you received',
    );
    expect(onRated).not.toHaveBeenCalled();
  });
});