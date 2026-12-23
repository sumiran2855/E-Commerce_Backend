import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { Types } from 'mongoose';
import { CouponAudience, DiscountType, RedemptionStatus } from './coupon.schema';
import { CouponService } from './coupon.service';

function makeLean<T>(value: T) {
  return { lean: jest.fn().mockResolvedValue(value) };
}

function createServiceMocks() {
  const couponModel = {
    create: jest.fn(),
    findOne: jest.fn(),
    findById: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    findOneAndUpdate: jest.fn(),
    updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
    find: jest.fn(),
    countDocuments: jest.fn(),
  };
  const userUsageModel = {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    updateOne: jest.fn().mockResolvedValue({ modifiedCount: 1 }),
  };
  const redemptionModel = {
    create: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
  };
  const connection = {};

  const service = new CouponService(
    couponModel as never,
    userUsageModel as never,
    redemptionModel as never,
    connection as never,
  );

  return { service, couponModel, userUsageModel, redemptionModel };
}

describe('CouponService', () => {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  it('calculates fixed, percentage with cap, and free shipping discounts accurately', () => {
    const { service } = createServiceMocks();

    expect(
      service.calculateDiscount(
        { discountType: DiscountType.FIXED, discountValue: 15000 },
        100000,
        4900,
      ),
    ).toEqual({
      discountAmountInPaise: 15000,
      freeDelivery: false,
      deliveryDiscountInPaise: 0,
      finalSubtotalInPaise: 85000,
      totalPayableInPaise: 89900,
    });

    expect(
      service.calculateDiscount(
        {
          discountType: DiscountType.PERCENTAGE,
          discountValue: 20,
          maxDiscountInPaise: 25000,
        },
        200000,
        0,
      ),
    ).toEqual({
      discountAmountInPaise: 25000,
      freeDelivery: false,
      deliveryDiscountInPaise: 0,
      finalSubtotalInPaise: 175000,
      totalPayableInPaise: 175000,
    });

    expect(
      service.calculateDiscount(
        { discountType: DiscountType.FREE_SHIPPING, discountValue: 0 },
        100000,
        9900,
      ),
    ).toEqual({
      discountAmountInPaise: 0,
      freeDelivery: true,
      deliveryDiscountInPaise: 9900,
      finalSubtotalInPaise: 100000,
      totalPayableInPaise: 100000,
    });
  });

  it('creates and validates coupon date and percentage rules', async () => {
    const { service, couponModel } = createServiceMocks();
    couponModel.create.mockResolvedValue({
      toObject: () => ({ code: 'SAVE10', isActive: true }),
    });

    const created = await service.createCoupon({
      code: 'save10',
      title: 'Save 10%',
      discountType: DiscountType.PERCENTAGE,
      discountValue: 10,
      startDate: yesterday.toISOString(),
      expiryDate: nextWeek.toISOString(),
    });
    expect(created.code).toBe('SAVE10');

    await expect(
      service.createCoupon({
        code: 'BADPCT',
        title: 'Invalid %',
        discountType: DiscountType.PERCENTAGE,
        discountValue: 150,
        startDate: yesterday.toISOString(),
        expiryDate: nextWeek.toISOString(),
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createCoupon({
        code: 'BADDATE',
        title: 'Invalid dates',
        discountType: DiscountType.FIXED,
        discountValue: 1000,
        startDate: nextWeek.toISOString(),
        expiryDate: yesterday.toISOString(),
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects non-existent, inactive, expired, min-order, and unauthenticated member coupons', async () => {
    const { service, couponModel, userUsageModel } = createServiceMocks();

    couponModel.findOne.mockReturnValueOnce(makeLean(null));
    await expect(
      service.validateCoupon({ code: 'MISSING', subtotalInPaise: 100000 }),
    ).rejects.toThrow(NotFoundException);

    couponModel.findOne.mockReturnValueOnce(
      makeLean({
        _id: new Types.ObjectId(),
        code: 'OFF',
        isActive: false,
        startDate: yesterday,
        expiryDate: nextWeek,
      }),
    );
    await expect(
      service.validateCoupon({ code: 'OFF', subtotalInPaise: 100000 }),
    ).rejects.toThrow(BadRequestException);

    couponModel.findOne.mockReturnValueOnce(
      makeLean({
        _id: new Types.ObjectId(),
        code: 'OLD',
        isActive: true,
        startDate: lastWeek,
        expiryDate: yesterday,
      }),
    );
    await expect(
      service.validateCoupon({ code: 'OLD', subtotalInPaise: 100000 }),
    ).rejects.toThrow(BadRequestException);

    couponModel.findOne.mockReturnValueOnce(
      makeLean({
        _id: new Types.ObjectId(),
        code: 'VIP',
        isActive: true,
        audience: CouponAudience.MEMBER,
        minOrderValueInPaise: 50000,
        startDate: yesterday,
        expiryDate: nextWeek,
      }),
    );
    await expect(
      service.validateCoupon({ code: 'VIP', subtotalInPaise: 100000 }),
    ).rejects.toThrow(UnauthorizedException);

    couponModel.findOne.mockReturnValueOnce(
      makeLean({
        _id: new Types.ObjectId(),
        code: 'MIN100',
        isActive: true,
        audience: CouponAudience.PUBLIC,
        minOrderValueInPaise: 100000,
        startDate: yesterday,
        expiryDate: nextWeek,
      }),
    );
    await expect(
      service.validateCoupon({ code: 'MIN100', subtotalInPaise: 50000 }),
    ).rejects.toThrow(BadRequestException);

    // Per-user usage limit reached
    const cid = new Types.ObjectId();
    couponModel.findOne.mockReturnValueOnce(
      makeLean({
        _id: cid,
        code: 'ONCE',
        isActive: true,
        audience: CouponAudience.PUBLIC,
        minOrderValueInPaise: 0,
        usageLimit: 100,
        usedCount: 1,
        reservedCount: 0,
        perUserLimit: 1,
        discountType: DiscountType.FIXED,
        discountValue: 10000,
        startDate: yesterday,
        expiryDate: nextWeek,
      }),
    );
    userUsageModel.findOne.mockReturnValueOnce(makeLean({ usageCount: 1, reservedCount: 0 }));
    await expect(
      service.validateCoupon({ code: 'ONCE', subtotalInPaise: 100000 }, 'user-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents duplicate single-use redemption and compensates global reservation', async () => {
    const { service, couponModel, userUsageModel, redemptionModel } = createServiceMocks();
    const couponId = new Types.ObjectId();

    couponModel.findOne.mockReturnValue(
      makeLean({
        _id: couponId,
        code: 'SINGLE',
        isActive: true,
        startDate: yesterday,
        expiryDate: nextWeek,
        minOrderValueInPaise: 0,
        usageLimit: 10,
        perUserLimit: 1,
        discountType: DiscountType.FIXED,
        discountValue: 10000,
      }),
    );
    redemptionModel.findOne.mockReturnValue(makeLean(null));
    couponModel.findOneAndUpdate.mockResolvedValue({ _id: couponId, reservedCount: 1 });
    userUsageModel.findOneAndUpdate
      .mockResolvedValueOnce({ couponId, userId: 'user-1', usageCount: 1, reservedCount: 0 })
      .mockResolvedValueOnce(null); // per-user limit hit

    await expect(
      service.reserveCoupon({
        code: 'SINGLE',
        userId: 'user-1',
        orderId: new Types.ObjectId().toString(),
        subtotalInPaise: 100000,
      }),
    ).rejects.toThrow(BadRequestException);

    // Must decrement global reservedCount back down
    expect(couponModel.updateOne).toHaveBeenCalledWith(
      { _id: couponId, reservedCount: { $gt: 0 } },
      { $inc: { reservedCount: -1 } },
    );
  });

  it('confirms a reserved coupon and updates both global and per-user counters', async () => {
    const { service, couponModel, userUsageModel, redemptionModel } = createServiceMocks();
    const couponId = new Types.ObjectId();
    const redemptionId = new Types.ObjectId();

    redemptionModel.findOneAndUpdate.mockResolvedValue({
      _id: redemptionId,
      couponId,
      couponCode: 'PLUS250',
      userId: 'user-1',
      status: RedemptionStatus.REDEEMED,
    });

    const result = await service.confirmRedemption({ orderId: 'order-1', couponId: String(couponId) });
    expect(result.status).toBe(RedemptionStatus.REDEEMED);
    expect(couponModel.updateOne).toHaveBeenCalledWith(
      { _id: couponId, reservedCount: { $gt: 0 } },
      { $inc: { reservedCount: -1, usedCount: 1 } },
      {},
    );
    expect(userUsageModel.updateOne).toHaveBeenCalledWith(
      { couponId, userId: 'user-1', reservedCount: { $gt: 0 } },
      { $inc: { reservedCount: -1, usageCount: 1 } },
      {},
    );
  });

  it('respects restoreOnCancel policy when releasing a redeemed coupon', async () => {
    const { service, couponModel, userUsageModel, redemptionModel } = createServiceMocks();
    const couponId = new Types.ObjectId();
    const redemptionId = new Types.ObjectId();

    // Policy: do NOT restore
    redemptionModel.findOneAndUpdate.mockResolvedValueOnce(null);
    redemptionModel.findOne.mockResolvedValueOnce({
      _id: redemptionId,
      couponId,
      userId: 'user-1',
      status: RedemptionStatus.REDEEMED,
    });
    couponModel.findById.mockReturnValueOnce(makeLean({ _id: couponId, restoreOnCancel: false }));

    const noRestore = await service.releaseOrRestore({ orderId: 'order-1' });
    expect(noRestore.restored).toBe(false);
    expect(couponModel.updateOne).not.toHaveBeenCalled();

    // Policy: DO restore
    redemptionModel.findOneAndUpdate
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        _id: redemptionId,
        couponId,
        userId: 'user-1',
        status: RedemptionStatus.RESTORED,
      });
    redemptionModel.findOne.mockResolvedValueOnce({
      _id: redemptionId,
      couponId,
      userId: 'user-1',
      status: RedemptionStatus.REDEEMED,
    });
    couponModel.findById.mockReturnValueOnce(makeLean({ _id: couponId, restoreOnCancel: true }));

    const restored = await service.releaseOrRestore({ orderId: 'order-2' });
    expect(restored.restored).toBe(true);
    expect(restored.status).toBe(RedemptionStatus.RESTORED);
    expect(couponModel.updateOne).toHaveBeenCalledWith(
      { _id: couponId, usedCount: { $gt: 0 } },
      { $inc: { usedCount: -1 } },
      {},
    );
    expect(userUsageModel.updateOne).toHaveBeenCalledWith(
      { couponId, userId: 'user-1', usageCount: { $gt: 0 } },
      { $inc: { usageCount: -1 } },
      {},
    );
  });
});
