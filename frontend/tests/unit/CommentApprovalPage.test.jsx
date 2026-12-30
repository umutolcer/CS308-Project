import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { getPendingComments, reviewComment } from '../../src/api/comments';
import CommentApprovalPage from '../../src/pages/CommentApprovalPage';

vi.mock('../../src/api/comments', () => ({
  getPendingComments: vi.fn(),
  reviewComment: vi.fn(),
}));

function makeComment(overrides) {
  return {
    _id: 'c1',
    text: 'Great laptop',
    user: { name: 'Ada' },
    product: { name: 'Laptop' },
    createdAt: '2026-11-30T10:00:00.000Z',
    ...overrides,
  };
}

const second = makeComment({ _id: 'c2', text: 'Too loud', user: { name: 'Can' }, product: { name: 'Mouse' } });

const approveButton = () => screen.findByRole('button', { name: 'Approve comment by Ada on Laptop' });
const rejectButton = () => screen.findByRole('button', { name: 'Reject comment by Ada on Laptop' });

beforeEach(() => {
  vi.resetAllMocks();
});

describe('CommentApprovalPage', () => {
  test('shows a loading message while comments load', () => {
    getPendingComments.mockReturnValue(new Promise(() => {}));
    render(<CommentApprovalPage />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading comments');
  });

  test('lists pending comments with the product name, the author and the text', async () => {
    getPendingComments.mockResolvedValue([makeComment(), second]);
    render(<CommentApprovalPage />);

    expect(await screen.findByRole('heading', { name: 'Laptop' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Mouse' })).toBeInTheDocument();
    expect(screen.getByText('Great laptop')).toBeInTheDocument();
    expect(screen.getByText(/Ada ·/)).toBeInTheDocument();
  });

  test.each([
    ['approved', approveButton, 'Comment approved.'],
    ['rejected', rejectButton, 'Comment rejected.'],
  ])('a comment that is %s leaves the list', async (decision, findButton, message) => {
    const user = userEvent.setup();
    getPendingComments.mockResolvedValue([makeComment(), second]);
    reviewComment.mockResolvedValue(makeComment({ status: decision }));
    render(<CommentApprovalPage />);

    await user.click(await findButton());

    expect(reviewComment).toHaveBeenCalledWith('c1', decision);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText('Great laptop')).not.toBeInTheDocument();
    expect(screen.getByText('Too loud')).toBeInTheDocument();
  });

  test('both buttons are disabled while the review is being saved', async () => {
    const user = userEvent.setup();
    getPendingComments.mockResolvedValue([makeComment()]);
    reviewComment.mockReturnValue(new Promise(() => {}));
    render(<CommentApprovalPage />);

    await user.click(await approveButton());

    expect(await approveButton()).toBeDisabled();
    expect(await rejectButton()).toBeDisabled();
  });

  test.each([
    [409, 'This comment has already been reviewed'],
    [404, 'Comment not found'],
  ])('a comment someone else handled (%i) leaves the list with the reason', async (status, message) => {
    const user = userEvent.setup();
    getPendingComments.mockResolvedValue([makeComment()]);
    reviewComment.mockRejectedValue(Object.assign(new Error(message), { status }));
    render(<CommentApprovalPage />);

    await user.click(await approveButton());

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText('Great laptop')).not.toBeInTheDocument();
  });

  test('keeps the comment and shows an error when the review fails', async () => {
    const user = userEvent.setup();
    getPendingComments.mockResolvedValue([makeComment()]);
    reviewComment.mockRejectedValue(new Error('Could not reach the server'));
    render(<CommentApprovalPage />);

    await user.click(await approveButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save: Could not reach the server');
    expect(screen.getByText('Great laptop')).toBeInTheDocument();
    await waitFor(async () => expect(await approveButton()).toBeEnabled());
  });

  test('shows HTML in a comment as plain text', async () => {
    getPendingComments.mockResolvedValue([makeComment({ text: '<img src=x onerror=alert(1)>' })]);
    const { container } = render(<CommentApprovalPage />);

    expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
  });

  test('still shows a comment whose product and author were deleted', async () => {
    getPendingComments.mockResolvedValue([makeComment({ product: null, user: null })]);
    render(<CommentApprovalPage />);

    expect(await screen.findByRole('heading', { name: 'Deleted product' })).toBeInTheDocument();
    expect(screen.getByText(/Deleted account/)).toBeInTheDocument();
  });

  test('shows a message when nothing is waiting', async () => {
    getPendingComments.mockResolvedValue([]);
    render(<CommentApprovalPage />);

    expect(await screen.findByText('No comments are waiting for approval.')).toBeInTheDocument();
  });

  test('shows an error and loads again on Try again', async () => {
    const user = userEvent.setup();
    getPendingComments.mockRejectedValueOnce(new Error('Could not reach the server'));
    getPendingComments.mockResolvedValueOnce([makeComment()]);
    render(<CommentApprovalPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load comments');
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Great laptop')).toBeInTheDocument();
  });
});
