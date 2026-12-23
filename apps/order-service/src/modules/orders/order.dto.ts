import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class OrderItemDto {
  @ApiProperty()
  @IsString()
  productId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sku?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sellerId?: string;

  @ApiProperty()
  @IsString()
  titleSnapshot: string;

  @ApiProperty()
  @IsInt()
  @Min(0)
  unitPriceInPaise: number;

  @ApiProperty()
  @IsInt()
  @Min(1)
  @Max(10)
  quantity: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageSnapshot?: string;
}

export class ShippingAddressDto {
  @ApiPropertyOptional({ example: 'addr-1' })
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional({ example: 'Home' })
  @IsOptional()
  @IsString()
  label?: string;

  @ApiProperty({ example: 'Aarav Sharma' })
  @IsString()
  @MinLength(2)
  fullName: string;

  @ApiProperty({ example: '9876543210' })
  @IsString()
  @Matches(/^(\+91[-\s]?)?[6-9]\d{9}$/)
  phone: string;

  @ApiProperty({ example: '42, 100ft Road, Indiranagar' })
  @IsString()
  @MinLength(4)
  line1: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  line2?: string;

  @ApiProperty({ example: 'Bengaluru' })
  @IsString()
  @MinLength(2)
  city: string;

  @ApiProperty({ example: 'Karnataka' })
  @IsString()
  @MinLength(2)
  state: string;

  @ApiProperty({ example: '560038' })
  @IsString()
  @Matches(/^[1-9][0-9]{5}$/)
  pincode: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  landmark?: string;
}

export class CreateOrderDto {
  @ApiProperty({ type: [OrderItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];

  @ApiProperty({ type: ShippingAddressDto })
  @ValidateNested()
  @Type(() => ShippingAddressDto)
  shippingAddress: ShippingAddressDto;

  @ApiPropertyOptional({ enum: ['standard', 'express'], default: 'standard' })
  @IsOptional()
  @IsIn(['standard', 'express'])
  deliveryMethod?: 'standard' | 'express';

  @ApiPropertyOptional({ example: 'WELCOME150', description: 'Optional coupon code to apply' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  couponCode?: string;
}

export class OrderActionReasonDto {
  @ApiPropertyOptional({ example: 'Customer requested cancellation' })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  reason?: string;
}
