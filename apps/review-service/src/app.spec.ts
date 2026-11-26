import { ReviewController } from './modules/reviews/review.controller';

describe('ReviewController', () => {
  it('returns service metadata', () => {
    expect(new ReviewController().status().data.service).toBe('review-service');
  });
});
