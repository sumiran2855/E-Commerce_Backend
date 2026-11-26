import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

@ApiTags('Inventory')
@Controller('api/v1/inventory')
export class InventoryController {
  @Get('status')
  @ApiOperation({ summary: 'Inventory service status' })
  status() {
    return createSuccessResponse({ service: 'inventory-service', database: 'DMarket_inventory' });
  }
}
