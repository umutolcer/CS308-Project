import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { submitComment } from '../../src/api/reviews';
import { ApiError } from '../../src/api/client';
import CommentForm from '../../src/components/CommentForm';

vi.mock('../../src/api/reviews', () => ({
  submitComment: vi.fn(),
}));

function renderForm() {
  return render(<CommentForm productId="abc" />);
}

describe('CommentForm', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test('an empty comment shows an error and is not sent', async () => {
    renderForm();

    await userEvent.click(screen.getByRole('button', { name: 'Send comment' }));

    expect(screen.getByText('Write a comment before sending')).toBeInTheDocument();
    expect(submitComment).not.toHaveBeenCalled();
  });

  test('a comment with only spaces is not sent', async () => {
    renderForm();

    await userEvent.type(screen.getByLabelText('Your comment'), '    ');
    await userEvent.click(screen.getByRole('button', { name: 'Send comment' }));

    expect(screen.getByText('Write a comment before sending')).toBeInTheDocument();
    expect(submitComment).not.toHaveBeenCalled();
  });

  test('sends the trimmed text, shows the waiting for approval message and clears the box', async () => {
    submitComment.mockResolvedValue({});
    renderForm();

    await userEvent.type(screen.getByLabelText('Your comment'), '  Great sound  ');
    await userEvent.click(screen.getByRole('button', { name: 'Send comment' }));

    expect(submitComment).toHaveBeenCalledWith('abc', 'Great sound');
    expect(
      await screen.findByText('Thank you! Your comment is waiting for approval.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Your comment')).toHaveValue('');
  });

  test('a failed send shows the error, keeps the text and no approval message', async () => {
    submitComment.mockRejectedValue(new ApiError('Could not reach the server', 0));
    renderForm();

    await userEvent.type(screen.getByLabelText('Your comment'), 'Great sound');
    await userEvent.click(screen.getByRole('button', { name: 'Send comment' }));

    expect(await screen.findByText('Could not reach the server')).toBeInTheDocument();
    expect(screen.getByLabelText('Your comment')).toHaveValue('Great sound');
    expect(screen.queryByText(/waiting for approval/)).not.toBeInTheDocument();
  });

  test('an expired session asks the user to log in again', async () => {
    submitComment.mockRejectedValue(new ApiError('Invalid or expired token', 401));
    renderForm();

    await userEvent.type(screen.getByLabelText('Your comment'), 'Great sound');
    await userEvent.click(screen.getByRole('button', { name: 'Send comment' }));

    expect(
      await screen.findByText('Your session has expired. Please log in again.'),
    ).toBeInTheDocument();
  });

  test('the button is disabled while the comment is being sent', async () => {
    submitComment.mockReturnValue(new Promise(() => {}));
    renderForm();

    await userEvent.type(screen.getByLabelText('Your comment'), 'Great sound');
    await userEvent.click(screen.getByRole('button', { name: 'Send comment' }));

    expect(await screen.findByRole('button', { name: 'Sending...' })).toBeDisabled();
  });
});