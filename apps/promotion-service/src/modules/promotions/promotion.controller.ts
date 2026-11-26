import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

@ApiTags('Promotions')
@Controller('api/v1/promotions')
export class PromotionController {
  @Get('status')
  @ApiOperation({ summary: 'Promotion service status' })
  status() {
    return createSuccessResponse({ service: 'promotion-service', database: 'DMarket_promotions' });
  }
}
