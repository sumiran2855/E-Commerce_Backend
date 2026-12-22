import { CartController } from './modules/cart/cart.controller';
import type { CartService } from './modules/cart/cart.service';

describe('CartController', () => {
  it('returns active cart summary', async () => {
    const mockService = {
      resolveActor: jest.fn().mockResolvedValue({ guestSessionId: 'guest-1' }),
      getCart: jest.fn().mockResolvedValue({
        items: [],
        itemCount: 0,
        subtotalInPaise: 0,
        deliveryChargeInPaise: 0,
        totalInPaise: 0,
      }),
    } as unknown as CartService;

    const controller = new CartController(mockService);
    const result = await controller.getCart({ headers: {} } as never);
    expect(result.success).toBe(true);
    expect(result.data.itemCount).toBe(0);
  });
});
