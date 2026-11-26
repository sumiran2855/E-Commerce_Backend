import { UserController } from './modules/profile/user.controller';

describe('UserController', () => {
  it('returns user-service status', () => {
    const controller = new UserController();
    expect(controller.getProfilePlaceholder().data.service).toBe('user-service');
  });
});
