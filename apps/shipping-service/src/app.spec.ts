import { ShippingController } from './modules/shipping/shipping.controller';

describe('ShippingController', () => {
  it('validates Indian PIN codes', () => {
    const controller = new ShippingController();
    expect(controller.checkServiceability('560001').data.serviceable).toBe(true);
    expect(controller.checkServiceability('000000').data.serviceable).toBe(false);
  });
});
