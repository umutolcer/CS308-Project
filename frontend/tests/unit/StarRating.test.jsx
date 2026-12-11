import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';

import StarRating from '../../src/components/StarRating';

describe('StarRating', () => {
  test('shows five stars in a group named after the product', () => {
    render(<StarRating productName="Sony" onRate={() => {}} />);

    expect(screen.getByRole('group', { name: 'Rate Sony' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Rate \d stars?$/ })).toHaveLength(5);
  });

  test('clicking a star sends its value', async () => {
    const onRate = vi.fn();
    render(<StarRating productName="Sony" onRate={onRate} />);

    await userEvent.click(screen.getByRole('button', { name: 'Rate 3 stars' }));

    expect(onRate).toHaveBeenCalledWith(3);
  });

  test('hovering a star lights up all the stars up to it', async () => {
    render(<StarRating productName="Sony" onRate={() => {}} />);

    await userEvent.hover(screen.getByRole('button', { name: 'Rate 3 stars' }));

    expect(screen.getByRole('button', { name: 'Rate 1 star' })).toHaveClass('star-button-active');
    expect(screen.getByRole('button', { name: 'Rate 3 stars' })).toHaveClass('star-button-active');
    expect(screen.getByRole('button', { name: 'Rate 4 stars' })).not.toHaveClass(
      'star-button-active',
    );
  });

  test('all stars are disabled while disabled', () => {
    render(<StarRating productName="Sony" onRate={() => {}} disabled />);

    for (const star of screen.getAllByRole('button')) {
      expect(star).toBeDisabled();
    }
  });
});