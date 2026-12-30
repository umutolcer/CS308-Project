import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';

import RatingSummary from '../../src/components/RatingSummary';

describe('RatingSummary', () => {
  test('shows the average with one decimal and the number of ratings', () => {
    render(<RatingSummary average={4.5} count={12} />);

    expect(screen.getByText('4.5 (12 ratings)')).toBeInTheDocument();
  });

  test('uses the singular for a single rating', () => {
    render(<RatingSummary average={5} count={1} />);

    expect(screen.getByText('5.0 (1 rating)')).toBeInTheDocument();
  });

  test('shows a message when there are no ratings', () => {
    render(<RatingSummary average={null} count={0} />);

    expect(screen.getByText('No ratings yet')).toBeInTheDocument();
  });

  test('shows the same message when the product has no rating fields', () => {
    render(<RatingSummary />);

    expect(screen.getByText('No ratings yet')).toBeInTheDocument();
  });
});