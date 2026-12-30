import { render, screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import CommentList from '../../src/components/CommentList';

const comments = [
  { _id: 'c1', text: 'Great sound', user: { name: 'Ada' }, createdAt: '2026-11-20T12:00:00Z' },
  { _id: 'c2', text: 'Battery could be better', createdAt: '2026-11-21T12:00:00Z' },
];

describe('CommentList', () => {
  test('shows the author, date and text of every comment', () => {
    render(<CommentList comments={comments} />);

    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    const first = within(rows[0]);
    expect(first.getByText('Ada')).toBeInTheDocument();
    expect(first.getByText('Great sound')).toBeInTheDocument();
    expect(first.getByText(/2026/)).toBeInTheDocument();
  });

  test('falls back to Customer when the author is unknown', () => {
    render(<CommentList comments={comments} />);

    expect(within(screen.getAllByRole('listitem')[1]).getByText('Customer')).toBeInTheDocument();
  });

  test('shows a message when there are no comments', () => {
    render(<CommentList comments={[]} />);

    expect(screen.getByText('No comments yet.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});