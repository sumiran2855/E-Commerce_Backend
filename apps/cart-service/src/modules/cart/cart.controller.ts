import { Body, Controller, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { createSuccessResponse } from '@dmarket/common';
import { AddCartItemDto, SyncCartDto, UpdateCartItemDto } from './cart.dto';
import { CartService } from './cart.service';

@ApiTags('Cart')
@Controller('api/v1/cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @ApiOperation({ summary: 'Get active cart for authenticated user or guest session' })
  async getCart(@Req() req: Request) {
    const actor = await this.cartService.resolveActor(req);
    const data = await this.cartService.getCart(actor);
    return createSuccessResponse(data);
  }

  @Post('items')
  @ApiOperation({ summary: 'Add or increment an item in cart' })
  async addItem(@Req() req: Request, @Body() dto: AddCartItemDto) {
    const actor = await this.cartService.resolveActor(req);
    const data = await this.cartService.addItem(actor, dto);
    return createSuccessResponse(data, 'Item added to cart');
  }

  @Patch('items/:productId')
  @ApiOperation({ summary: 'Update cart item quantity' })
  async updateItem(
    @Req() req: Request,
    @Param('productId') productId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    const actor = await this.cartService.resolveActor(req);
    const data = await this.cartService.updateItemQuantity(actor, productId, dto.quantity);
    return createSuccessResponse(data, 'Cart updated');
  }

  @Delete('items/:productId')
  @ApiOperation({ summary: 'Remove item from cart' })
  async removeItem(@Req() req: Request, @Param('productId') productId: string) {
    const actor = await this.cartService.resolveActor(req);
    const data = await this.cartService.removeItem(actor, productId);
    return createSuccessResponse(data, 'Item removed from cart');
  }

  @Post('sync')
  @ApiOperation({ summary: 'Sync cart items from client store' })
  async syncCart(@Req() req: Request, @Body() dto: SyncCartDto) {
    const actor = await this.cartService.resolveActor(req);
    const data = await this.cartService.syncCart(actor, dto.items);
    return createSuccessResponse(data, 'Cart synchronized');
  }

  @Delete()
  @ApiOperation({ summary: 'Clear active cart' })
  async clearCart(@Req() req: Request) {
    const actor = await this.cartService.resolveActor(req);
    const data = await this.cartService.clearCart(actor);
    return createSuccessResponse(data, 'Cart cleared');
  }
}
