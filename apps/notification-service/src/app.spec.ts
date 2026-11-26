import { NotificationController } from './modules/notifications/notification.controller';

describe('NotificationController', () => {
  it('returns supported channels', () => {
    expect(new NotificationController().status().data.channels).toContain('email');
  });
});
