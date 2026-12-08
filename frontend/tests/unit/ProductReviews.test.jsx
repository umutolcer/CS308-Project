import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { getComments, getReviewEligibility, submitRating } from '../../src/api/reviews';
import ProductReviews from '../../src/components/ProductReviews';

const { authState } = vi.hoisted(() => ({ authState: { value: { user: null } } }));

vi.mock('../../src/api/reviews', () => ({
  getReviewEligibility: vi.fn(),
  submitRating: vi.fn(),
  getComments: vi.fn(),
  submitComment: vi.fn(),
}));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => authState.value,
}));

const loggedIn = { user: { name: 'Ada' } };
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
    getComments.mockResolvedValue([]);
  });

  test('a guest sees no stars and nothing is requested for eligibility', async () => {
    renderReviews();

    await screen.findByText('No comments yet.');

    expect(screen.queryByRole('group', { name: /^Rate / })).not.toBeInTheDocument();
    expect(getReviewEligibility).not.toHaveBeenCalled();
  });

  test('a customer who cannot rate sees no stars', async () => {
    authState.value = loggedIn;
    getReviewEligibility.mockResolvedValue({ canRate: false, canComment: false });
    renderReviews();

    await vi.waitFor(() => expect(getReviewEligibility).toHaveBeenCalledWith('abc'));

    expect(screen.queryByRole('group', { name: /^Rate / })).not.toBeInTheDocument();
  });

  test('a customer who can rate sees five clickable stars', async () => {
    authState.value = loggedIn;
    getReviewEligibility.mockResolvedValue({ canRate: true, canComment: false });
    renderReviews();

    expect(await screen.findAllByRole('button', { name: /^Rate \d stars?$/ })).toHaveLength(5);
  });

  test('clicking a star sends the rating, thanks the customer and asks for a refresh', async () => {
    authState.value = loggedIn;
    getReviewEligibility.mockResolvedValue({ canRate: true, canComment: false });
    submitRating.mockResolvedValue({});
    renderReviews();

    await userEvent.click(await screen.findByRole('button', { name: 'Rate 4 stars' }));

    expect(submitRating).toHaveBeenCalledWith('abc', 4);
    expect(await screen.findByText('Thanks! You rated this product 4 out of 5.')).toBeInTheDocument();
    expect(onRated).toHaveBeenCalledTimes(1);
  });

  test('a failed rating shows the error and does not refresh', async () => {
    authState.value = loggedIn;
    getReviewEligibility.mockResolvedValue({ canRate: true, canComment: false });
    submitRating.mockRejectedValue(new Error('Could not reach the server'));
    renderReviews();

    await userEvent.click(await screen.findByRole('button', { name: 'Rate 2 stars' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server');
    expect(onRated).not.toHaveBeenCalled();
  });
});

describe('ProductReviews comments', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    authState.value = { user: null };
    onRated = vi.fn();
  });

  test('requests the comments of the product', async () => {
    getComments.mockResolvedValue([]);
    renderReviews();

    await screen.findByText('No comments yet.');

    expect(getComments).toHaveBeenCalledWith('abc');
  });

  test('shows a loading indicator while the comments load', () => {
    getComments.mockReturnValue(new Promise(() => {}));
    renderReviews();

    expect(screen.getByRole('status')).toHaveTextContent('Loading comments');
  });

  test('guests also see the approved comments', async () => {
    getComments.mockResolvedValue([
      { _id: 'c1', text: 'Great sound', user: { name: 'Ada' }, createdAt: '2026-11-20T12:00:00Z' },
    ]);
    renderReviews();

    expect(await screen.findByText('Great sound')).toBeInTheDocument();
    expect(screen.getByText('Ada')).toBeInTheDocument();
  });

  test('shows an error when the comments cannot be loaded', async () => {
    getComments.mockRejectedValue(new Error('Could not reach the server'));
    renderReviews();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server');
  });
});