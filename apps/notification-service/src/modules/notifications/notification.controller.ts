import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { createSuccessResponse } from '@dmarket/common';

@ApiTags('Notifications')
@Controller('api/v1/notifications')
export class NotificationController {
  @Get('status')
  @ApiOperation({ summary: 'Notification service status' })
  status() {
    return createSuccessResponse({
      service: 'notification-service',
      database: 'DMarket_notifications',
      channels: ['email', 'sms', 'in-app'],
    });
  }
}
