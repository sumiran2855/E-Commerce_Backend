import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

@ApiTags('Reviews')
@Controller('api/v1/reviews')
export class ReviewController {
  @Get('status')
  @ApiOperation({ summary: 'Review service status' })
  status() {
    return createSuccessResponse({ service: 'review-service', database: 'DMarket_reviews' });
  }
}
