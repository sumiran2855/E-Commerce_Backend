import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { createSuccessResponse } from '@dmarket/common';
import { CreateOrderDto, OrderActionReasonDto } from './order.dto';
import { OrderService } from './order.service';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('api/v1/orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  @ApiOperation({ summary: 'Create order from checkout (reserves coupon if provided)' })
  async createOrder(@Req() req: Request, @Body() dto: CreateOrderDto) {
    const userId = await this.orderService.resolveUserId(req);
    const order = await this.orderService.createOrder(userId, dto);
    return createSuccessResponse(order, 'Order created and ready for payment');
  }

  @Post(':id/confirm-payment')
  @ApiOperation({ summary: 'Confirm payment and finalize coupon redemption for an order' })
  async confirmPayment(@Req() req: Request, @Param('id') id: string) {
    const userId = await this.orderService.resolveUserId(req);
    const order = await this.orderService.confirmOrderPayment(userId, id);
    return createSuccessResponse(order, 'Order payment confirmed');
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel an order and release or restore applied coupon usage' })
  async cancelOrder(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: OrderActionReasonDto,
  ) {
    const userId = await this.orderService.resolveUserId(req);
    const order = await this.orderService.cancelOrder(userId, id, dto?.reason);
    return createSuccessResponse(order, 'Order cancelled');
  }

  @Post(':id/refund')
  @ApiOperation({ summary: 'Mark order refunded and restore coupon usage per policy' })
  async refundOrder(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() dto: OrderActionReasonDto,
  ) {
    const userId = await this.orderService.resolveUserId(req);
    const order = await this.orderService.refundOrder(userId, id, dto?.reason);
    return createSuccessResponse(order, 'Order refunded');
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
