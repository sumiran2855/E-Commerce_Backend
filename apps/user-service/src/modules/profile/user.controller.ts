import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

@ApiTags('Users')
@Controller('api/v1/users')
export class UserController {
  @Get('me')
  @ApiOperation({ summary: 'Get customer profile shell' })
  getProfilePlaceholder() {
    return createSuccessResponse({
      service: 'user-service',
      database: 'DMarket_users',
      status: 'ready',
    });
  }
}
