import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

@ApiTags('Payments')
@Controller('api/v1/payments')
export class PaymentController {
  @Get('status')
  @ApiOperation({ summary: 'Payment service foundation status' })
  status() {
    return createSuccessResponse({
      service: 'payment-service',
      database: 'DMarket_payments',
      supportedMethods: ['DIGITAL', 'COD'],
    });
  }
}
