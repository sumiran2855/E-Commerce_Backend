import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { createSuccessResponse } from '@dmarket/common';
import {
  ConfirmCouponDto,
  CreateCouponDto,
  ReleaseCouponDto,
  ReserveCouponDto,
  ToggleCouponStatusDto,
  UpdateCouponDto,
  ValidateCouponDto,
} from './coupon.dto';
import { CouponService } from './coupon.service';

@ApiTags('Coupons')
@Controller('api/v1/coupons')
export class CouponController {
  constructor(private readonly couponService: CouponService) {}

  @Get()
  @ApiOperation({ summary: 'List available coupons (all for admins, active for shoppers)' })
  async listCoupons(
    @Req() req: Request,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('isActive') isActive?: string,
    @Query('category') category?: string,
  ) {
    const session = await this.couponService.resolveSession(req);
    const isAdmin = session?.role === 'ADMIN' || session?.role === 'SUPER_ADMIN';
    const result = await this.couponService.listCoupons({
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      category,
      isAdmin,
      isAuthenticated: Boolean(session),
    });
    return createSuccessResponse(result.items, 'Coupons fetched', result.meta);
  }

  @Post('validate')
  @ApiOperation({ summary: 'Validate a coupon code and preview server-calculated discount' })
  async validateCoupon(@Req() req: Request, @Body() dto: ValidateCouponDto) {
    const session = await this.couponService.resolveSession(req);
    const result = await this.couponService.validateCoupon(dto, session?.userId);
    return createSuccessResponse(result, 'Coupon is valid');
  }

  @Get('my-usage')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get authenticated user coupon usage history' })
  async getMyUsage(
    @Req() req: Request,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const session = await this.couponService.requireAuth(req);
    const result = await this.couponService.getUserUsageHistory(
      session.userId,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
    return createSuccessResponse(result.items, 'Coupon usage history fetched', result.meta);
  }

  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new coupon (Admin only)' })
  async createCoupon(@Req() req: Request, @Body() dto: CreateCouponDto) {
    const admin = await this.couponService.requireAdmin(req);
    const created = await this.couponService.createCoupon(dto, admin.userId);
    return createSuccessResponse(created, 'Coupon created successfully');
  }

  @Post('internal/reserve')
  @ApiOperation({ summary: 'Internal: atomically reserve coupon usage for a pending order' })
  async reserveInternal(@Req() req: Request, @Body() dto: ReserveCouponDto) {
    this.couponService.assertInternalSecret(req);
    const reserved = await this.couponService.reserveCoupon(dto);
    return createSuccessResponse(reserved, 'Coupon reserved');
  }

  @Post('internal/confirm')
  @ApiOperation({ summary: 'Internal: confirm coupon redemption after payment success' })
  async confirmInternal(@Req() req: Request, @Body() dto: ConfirmCouponDto) {
    this.couponService.assertInternalSecret(req);
    const confirmed = await this.couponService.confirmRedemption(dto);
    return createSuccessResponse(confirmed, 'Coupon redemption confirmed');
  }

  @Post('internal/release')
  @ApiOperation({ summary: 'Internal: release reservation or restore redeemed coupon usage' })
  async releaseInternal(@Req() req: Request, @Body() dto: ReleaseCouponDto) {
    this.couponService.assertInternalSecret(req);
    const released = await this.couponService.releaseOrRestore(dto);
    return createSuccessResponse(released, 'Coupon reservation updated');
  }

  @Get(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get coupon details by ID (Admin only)' })
  async getCoupon(@Req() req: Request, @Param('id') id: string) {
    await this.couponService.requireAdmin(req);
    const coupon = await this.couponService.getCouponById(id);
    return createSuccessResponse(coupon);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update coupon configuration (Admin only)' })
  async updateCoupon(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: UpdateCouponDto,
  ) {
    await this.couponService.requireAdmin(req);
    const updated = await this.couponService.updateCoupon(id, dto);
    return createSuccessResponse(updated, 'Coupon updated successfully');
  }

  @Patch(':id/status')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Activate or deactivate a coupon (Admin only)' })
  async toggleStatus(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: ToggleCouponStatusDto,
  ) {
    await this.couponService.requireAdmin(req);
    const updated = await this.couponService.setCouponStatus(id, dto.isActive);
    return createSuccessResponse(
      updated,
      dto.isActive ? 'Coupon activated' : 'Coupon deactivated',
    );
  }

  @Get(':id/usage')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get usage/redemption history for a coupon (Admin only)' })
  async getCouponUsage(
    @Req() req: Request,
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    await this.couponService.requireAdmin(req);
    const result = await this.couponService.getCouponUsageHistory(
      id,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
    return createSuccessResponse(result.items, 'Coupon usage history fetched', result.meta);
  }
}
