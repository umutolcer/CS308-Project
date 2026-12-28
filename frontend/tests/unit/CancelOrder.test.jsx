import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { cancelOrder } from '../../src/api/orders';
import CancelOrder from '../../src/components/CancelOrder';

vi.mock('../../src/api/orders', () => ({ cancelOrder: vi.fn() }));

function renderCancel(status = 'processing') {
  const onCancelled = vi.fn();
  const onOutdated = vi.fn();
  render(
    <CancelOrder order={{ _id: 'o1', status }} onCancelled={onCancelled} onOutdated={onOutdated} />,
  );
  return { onCancelled, onOutdated, user: userEvent.setup() };
}

const button = (name) => screen.getByRole('button', { name });

describe('CancelOrder', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test.each(['in-transit', 'delivered', 'cancelled'])('shows no button for a %s order', (status) => {
    renderCancel(status);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test('asks for a confirmation before anything is sent', async () => {
    const { user } = renderCancel();

    await user.click(button('Cancel order'));

    expect(screen.getByText('Cancel this order? This cannot be undone.')).toBeInTheDocument();
    expect(cancelOrder).not.toHaveBeenCalled();
  });

  test('Keep order closes the confirmation without cancelling', async () => {
    const { user } = renderCancel();
    await user.click(button('Cancel order'));

    await user.click(button('Keep order'));

    expect(button('Cancel order')).toBeInTheDocument();
    expect(cancelOrder).not.toHaveBeenCalled();
  });

  test('cancels the order after the confirmation and reports it', async () => {
    // Arrange
    cancelOrder.mockResolvedValue({ _id: 'o1', status: 'cancelled' });
    const { user, onCancelled } = renderCancel();
    await user.click(button('Cancel order'));

    // Act
    await user.click(button('Yes, cancel order'));

    // Assert
    expect(await screen.findByRole('status')).toHaveTextContent('Your order was cancelled.');
    expect(cancelOrder).toHaveBeenCalledWith('o1');
    expect(onCancelled).toHaveBeenCalledWith('o1');
  });

  test('a second click while cancelling does not send another request', async () => {
    cancelOrder.mockReturnValue(new Promise(() => {}));
    const { user } = renderCancel();
    await user.click(button('Cancel order'));
    await user.click(button('Yes, cancel order'));

    await user.click(button('Cancelling…'));

    expect(button('Cancelling…')).toBeDisabled();
    expect(button('Keep order')).toBeDisabled();
    expect(cancelOrder).toHaveBeenCalledTimes(1);
  });

  test('says the order cannot be cancelled anymore when the server answers 409', async () => {
    cancelOrder.mockRejectedValue(Object.assign(new Error('Only processing orders'), { status: 409 }));
    const { user, onCancelled, onOutdated } = renderCancel();
    await user.click(button('Cancel order'));

    await user.click(button('Yes, cancel order'));

    expect(await screen.findByRole('alert')).toHaveTextContent('This order can no longer be cancelled.');
    expect(onOutdated).toHaveBeenCalledTimes(1);
    expect(onCancelled).not.toHaveBeenCalled();
  });

  test('shows other errors and lets the customer try again', async () => {
    cancelOrder.mockRejectedValue(Object.assign(new Error('Could not reach the server'), { status: 0 }));
    const { user, onOutdated } = renderCancel();
    await user.click(button('Cancel order'));

    await user.click(button('Yes, cancel order'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not cancel the order: Could not reach the server',
    );
    expect(button('Cancel order')).toBeEnabled();
    expect(onOutdated).not.toHaveBeenCalled();
  });
});
