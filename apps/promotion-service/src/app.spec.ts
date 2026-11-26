import { PromotionController } from './modules/promotions/promotion.controller';

describe('PromotionController', () => {
  it('returns service metadata', () => {
    expect(new PromotionController().status().data.service).toBe('promotion-service');
  });
});
