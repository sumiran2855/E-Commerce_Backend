import { OrderController } from './modules/orders/order.controller';
import { OrderStatus } from './modules/orders/order.schema';
import { OrderService } from './modules/orders/order.service';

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

describe('OrderService coupon integration', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reserves coupon server-side and computes final order total', async () => {
    const createdDocs: Record<string, unknown>[] = [];
    const orderModel = {
      create: jest.fn().mockImplementation((doc: Record<string, unknown>) => {
        createdDocs.push(doc);
        return Promise.resolve({ toObject: () => doc });
      }),
    };

    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        data: {
          redemptionId: 'red-1',
          couponId: 'coup-1',
          code: 'WELCOME150',
          discountAmountInPaise: 15000,
          freeDelivery: false,
        },
      }),
    } as Response);

    const service = new OrderService(orderModel as never);
    const order = (await service.createOrder('user-1', {
      items: [
        {
          productId: 'prod-1',
          titleSnapshot: 'Earbuds',
          unitPriceInPaise: 179900,
          quantity: 1,
        },
      ],
      shippingAddress: {
        fullName: 'Aarav Sharma',
        phone: '9876543210',
        line1: '42 Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560038',
      },
      deliveryMethod: 'standard',
      couponCode: 'welcome150',
    })) as unknown as Record<string, unknown>;

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(order['couponCode']).toBe('WELCOME150');
    expect(order['couponDiscountInPaise']).toBe(15000);
    expect(order['couponRedemptionStatus']).toBe('RESERVED');
    expect(order['totalInPaise']).toBe(164900);
    expect(order['status']).toBe(OrderStatus.PENDING);
  });
});
