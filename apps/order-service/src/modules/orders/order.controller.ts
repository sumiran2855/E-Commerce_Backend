import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

@ApiTags('Orders')
@Controller('api/v1/orders')
export class OrderController {
  @Get()
  @ApiOperation({ summary: 'List orders (foundation contract)' })
  listOrdersPlaceholder() {
    return createSuccessResponse([], 'Order service foundation ready', {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
  }
}
