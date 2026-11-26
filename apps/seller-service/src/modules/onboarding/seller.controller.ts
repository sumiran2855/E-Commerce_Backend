import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

@ApiTags('Sellers')
@Controller('api/v1/sellers')
export class SellerController {
  @Get('me')
  @ApiOperation({ summary: 'Get seller profile and onboarding status shell' })
  getSellerPlaceholder() {
    return createSuccessResponse({
      service: 'seller-service',
      database: 'DMarket_sellers',
      status: 'ready',
    });
  }
}
