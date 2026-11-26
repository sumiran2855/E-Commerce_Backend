import { SellerController } from './modules/onboarding/seller.controller';

describe('SellerController', () => {
  it('returns seller-service status', () => {
    const controller = new SellerController();
    expect(controller.getSellerPlaceholder().data.service).toBe('seller-service');
  });
});
