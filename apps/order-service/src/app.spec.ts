import { OrderController } from './modules/orders/order.controller';
import type { OrderService } from './modules/orders/order.service';

describe('OrderController', () => {
  it('lists orders for authenticated user', async () => {
    const mockService = {
      resolveUserId: jest.fn().mockResolvedValue('user-1'),
      listOrders: jest.fn().mockResolvedValue({
        items: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
      }),
    } as unknown as OrderService;

    const controller = new OrderController(mockService);
    const result = await controller.listOrders({ headers: {} } as never);
    expect(result.success).toBe(true);
    expect(result.data).toEqual([]);
  });
});
