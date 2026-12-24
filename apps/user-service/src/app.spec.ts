import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { UserController } from './modules/profile/user.controller';
import { UserService } from './modules/profile/user.service';

describe('UserService', () => {
  const session = { userId: 'auth-1', email: 'aarav@example.com', role: 'CUSTOMER' };

  it('rejects oversized or invalid avatar images', async () => {
    const profileModel = {
      findOne: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue({ authUserId: 'auth-1', addresses: [] }) }),
    };
    const service = new UserService(profileModel as never);

    await expect(
      service.updateAvatar(session, { avatarUrl: 'http://insecure.example.com/a.png' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('requires DELETE confirmation text for account deletion request', async () => {
    const profileModel = {};
    const service = new UserService(profileModel as never);

    await expect(
      service.requestAccountDeletion(session, { confirmText: 'no' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('promotes the remaining address to default when deleting the default address', async () => {
    const id1 = new Types.ObjectId();
    const id2 = new Types.ObjectId();
    const doc = {
      authUserId: 'auth-1',
      addresses: [
        { _id: id1, label: 'Home', isDefaultShipping: true, isDefaultBilling: true, isDefault: true },
        { _id: id2, label: 'Work', isDefaultShipping: false, isDefaultBilling: false, isDefault: false },
      ],
      save: jest.fn().mockImplementation(function (this: typeof doc) {
        return Promise.resolve({ toObject: () => this });
      }),
    };
    const profileModel = { findOne: jest.fn().mockResolvedValue(doc) };
    const service = new UserService(profileModel as never);

    const remaining = await service.deleteAddress(session, String(id1));
    expect(remaining).toHaveLength(1);
    expect(remaining[0]!.isDefaultShipping).toBe(true);
    expect(remaining[0]!.isDefaultBilling).toBe(true);
  });

  it('delegates GET /users/me to UserService', async () => {
    const mockService = {
      requireSession: jest.fn().mockResolvedValue(session),
      getMyProfile: jest.fn().mockResolvedValue({ authUserId: 'auth-1', fullName: 'Aarav' }),
    } as unknown as UserService;
    const controller = new UserController(mockService);
    const res = await controller.getMyProfile({ headers: {} } as never);
    expect(res.success).toBe(true);
    expect(res.data.fullName).toBe('Aarav');
  });
});
