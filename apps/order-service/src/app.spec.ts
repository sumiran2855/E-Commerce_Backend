import { OrderController } from './modules/orders/order.controller';
import { OrderStatus, VALID_ORDER_TRANSITIONS } from './modules/orders/order.schema';

describe('Order domain rules', () => {
  it('enforces valid order state transitions', () => {
    expect(VALID_ORDER_TRANSITIONS[OrderStatus.PENDING]).toContain(OrderStatus.CONFIRMED);
    expect(VALID_ORDER_TRANSITIONS[OrderStatus.DELIVERED]).not.toContain(OrderStatus.CANCELLED);
    expect(new OrderController().listOrdersPlaceholder().success).toBe(true);
  });
});
