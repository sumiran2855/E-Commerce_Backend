import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { createSuccessResponse } from '@dmarket/common';
import { CreateOrderDto } from './order.dto';
import { OrderService } from './order.service';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('api/v1/orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  @ApiOperation({ summary: 'Create order from checkout (pending payment handoff)' })
  async createOrder(@Req() req: Request, @Body() dto: CreateOrderDto) {
    const userId = await this.orderService.resolveUserId(req);
    const order = await this.orderService.createOrder(userId, dto);
    return createSuccessResponse(order, 'Order created and ready for payment');
  }

  @Get()
  @ApiOperation({ summary: 'List orders for authenticated customer' })
  async listOrders(
    @Req() req: Request,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const userId = await this.orderService.resolveUserId(req);
    const result = await this.orderService.listOrders(
      userId,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
    return createSuccessResponse(result.items, 'Orders fetched', result.meta);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order details by ID' })
  async getOrder(@Req() req: Request, @Param('id') id: string) {
    const userId = await this.orderService.resolveUserId(req);
    const order = await this.orderService.getOrderById(userId, id);
    return createSuccessResponse(order);
  }
}
