import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';
import { INDIAN_PIN_CODE_REGEX } from '@dmarket/validation';

@ApiTags('Shipping')
@Controller('api/v1/shipping')
export class ShippingController {
  @Get('serviceability')
  @ApiOperation({ summary: 'Check Indian PIN code serviceability' })
  checkServiceability(@Query('pinCode') pinCode = '560001') {
    const valid = INDIAN_PIN_CODE_REGEX.test(pinCode);
    return createSuccessResponse({
      pinCode,
      serviceable: valid,
      estimatedDays: valid ? 3 : null,
    });
  }
}
