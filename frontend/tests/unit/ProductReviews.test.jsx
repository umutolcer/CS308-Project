import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { getReviewEligibility, submitRating } from '../../src/api/reviews';
import ProductReviews from '../../src/components/ProductReviews';

const { authState } = vi.hoisted(() => ({ authState: { value: { user: null } } }));

vi.mock('../../src/api/reviews', () => ({
  getReviewEligibility: vi.fn(),
  submitRating: vi.fn(),
}));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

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

  test('a guest sees nothing and nothing is requested', () => {
    const { container } = renderReviews();

    expect(container).toBeEmptyDOMElement();
    expect(getReviewEligibility).not.toHaveBeenCalled();
  });

  test('a customer who cannot rate sees no stars', async () => {
    authState.value = { user: { name: 'Ada' } };
    getReviewEligibility.mockResolvedValue({ canRate: false, canComment: false });
    renderReviews();

    await vi.waitFor(() => expect(getReviewEligibility).toHaveBeenCalledWith('abc'));

    expect(screen.queryByRole('group', { name: /^Rate / })).not.toBeInTheDocument();
  });

  test('a customer who can rate sees five clickable stars', async () => {
    authState.value = { user: { name: 'Ada' } };
    getReviewEligibility.mockResolvedValue({ canRate: true, canComment: false });
    renderReviews();

    expect(await screen.findAllByRole('button', { name: /^Rate \d stars?$/ })).toHaveLength(5);
  });

  test('clicking a star sends the rating, thanks the customer and asks for a refresh', async () => {
    authState.value = { user: { name: 'Ada' } };
    getReviewEligibility.mockResolvedValue({ canRate: true, canComment: false });
    submitRating.mockResolvedValue({});
    renderReviews();

    await userEvent.click(await screen.findByRole('button', { name: 'Rate 4 stars' }));

    expect(submitRating).toHaveBeenCalledWith('abc', 4);
    expect(await screen.findByText('Thanks! You rated this product 4 out of 5.')).toBeInTheDocument();
    expect(onRated).toHaveBeenCalledTimes(1);
  });

  test('a failed rating shows the error and does not refresh', async () => {
    authState.value = { user: { name: 'Ada' } };
    getReviewEligibility.mockResolvedValue({ canRate: true, canComment: false });
    submitRating.mockRejectedValue(new Error('Could not reach the server'));
    renderReviews();

    await userEvent.click(await screen.findByRole('button', { name: 'Rate 2 stars' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server');
    expect(onRated).not.toHaveBeenCalled();
  });
});