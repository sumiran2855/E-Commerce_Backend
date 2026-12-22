import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsInt, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';

export class AddCartItemDto {
  @ApiProperty({ example: 'prod-1' })
  @IsString()
  productId: string;

  @ApiPropertyOptional({ example: 'SKU-PROD-1' })
  @IsOptional()
  @IsString()
  sku?: string;

  @ApiPropertyOptional({ example: 'AuraTech Official Store' })
  @IsOptional()
  @IsString()
  sellerId?: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: 10 })
  @IsInt()
  @Min(1)
  @Max(10)
  quantity: number;

  @ApiProperty({ example: 699900 })
  @IsInt()
  @Min(0)
  displayPriceInPaise: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  titleSnapshot?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  imageSnapshot?: string;
}

export class UpdateCartItemDto {
  @ApiProperty({ example: 2, minimum: 0, maximum: 10 })
  @IsInt()
  @Min(0)
  @Max(10)
  quantity: number;
}

export class SyncCartDto {
  @ApiProperty({ type: [AddCartItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AddCartItemDto)
  items: AddCartItemDto[];
}
