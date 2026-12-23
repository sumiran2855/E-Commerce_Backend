import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { CouponAudience, DiscountType } from './coupon.schema';

export class CreateCouponDto {
  @ApiProperty({ example: 'WELCOME150' })
  @IsString()
  @MinLength(3)
  @MaxLength(32)
  @Matches(/^[A-Za-z0-9_-]+$/, {
    message: 'Coupon code may only contain letters, numbers, hyphens, and underscores',
  })
  code: string;

  @ApiProperty({ example: 'Flat ₹150 off your first order' })
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ enum: DiscountType })
  @IsEnum(DiscountType)
  discountType: DiscountType;

  @ApiProperty({ example: 15000, description: 'Percentage (1-100) or fixed discount in paise' })
  @IsNumber()
  @Min(0)
  discountValue: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  minOrderValueInPaise?: number;

  @ApiPropertyOptional({ description: 'Max discount cap in paise for percentage coupons' })
  @IsOptional()
  @IsInt()
  @Min(0)
  maxDiscountInPaise?: number;

  @ApiPropertyOptional({ description: 'Global max usage count across all users' })
  @IsOptional()
  @IsInt()
  @Min(1)
  usageLimit?: number;

  @ApiPropertyOptional({ default: 1, description: 'Max uses allowed per user' })
  @IsOptional()
  @IsInt()
  @Min(1)
  perUserLimit?: number;

  @ApiPropertyOptional({ enum: CouponAudience, default: CouponAudience.PUBLIC })
  @IsOptional()
  @IsEnum(CouponAudience)
  audience?: CouponAudience;

  @ApiPropertyOptional({ example: 'electronics' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  category?: string;

  @ApiProperty({ example: '2026-01-01T00:00:00.000Z' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ example: '2027-01-01T00:00:00.000Z' })
  @IsDateString()
  expiryDate: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  restoreOnCancel?: boolean;
}

export class UpdateCouponDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ enum: DiscountType })
  @IsOptional()
  @IsEnum(DiscountType)
  discountType?: DiscountType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  discountValue?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  minOrderValueInPaise?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  maxDiscountInPaise?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  usageLimit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  perUserLimit?: number;

  @ApiPropertyOptional({ enum: CouponAudience })
  @IsOptional()
  @IsEnum(CouponAudience)
  audience?: CouponAudience;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  category?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expiryDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  restoreOnCancel?: boolean;
}

export class ToggleCouponStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive: boolean;
}

export class ValidateCouponDto {
  @ApiProperty({ example: 'WELCOME150' })
  @IsString()
  @MinLength(1)
  code: string;

  @ApiProperty({ example: 179900 })
  @IsInt()
  @Min(0)
  subtotalInPaise: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  deliveryChargeInPaise?: number;
}

export class ReserveCouponDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  code: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  userId: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  orderId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  orderNumber?: string;

  @ApiProperty()
  @IsInt()
  @Min(0)
  subtotalInPaise: number;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  deliveryChargeInPaise?: number;
}

export class ConfirmCouponDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  orderId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  couponId?: string;
}

export class ReleaseCouponDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  orderId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  couponId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}
