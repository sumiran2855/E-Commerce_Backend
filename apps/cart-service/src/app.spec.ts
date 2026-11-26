import { CartController } from './modules/cart/cart.controller';

describe('CartController', () => {
  it('returns cart foundation', () => {
    expect(new CartController().getCartPlaceholder().data.service).toBe('cart-service');
  });
});
