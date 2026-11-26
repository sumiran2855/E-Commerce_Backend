import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

@ApiTags('Catalog')
@Controller('api/v1/products')
export class CatalogController {
  @Get()
  @ApiOperation({ summary: 'List catalog products (foundation contract)' })
  listProductsPlaceholder() {
    return createSuccessResponse([], 'Catalog service foundation ready', {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    });
  }
}
