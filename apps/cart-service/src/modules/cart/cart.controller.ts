import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

@ApiTags('Cart')
@Controller('api/v1/cart')
export class CartController {
  @Get()
  @ApiOperation({ summary: 'Get cart foundation' })
  getCartPlaceholder() {
    return createSuccessResponse({ service: 'cart-service', database: 'DMarket_carts', items: [] });
  }
}
