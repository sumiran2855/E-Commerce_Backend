import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Request } from 'express';
import type { Model } from 'mongoose';
import type { AddCartItemDto } from './cart.dto';
import { Cart, type CartDocument, type CartItem } from './cart.schema';

export interface CartActor {
  userId?: string;
  guestSessionId?: string;
}

export interface CartSummaryResponse {
  items: CartItem[];
  itemCount: number;
  subtotalInPaise: number;
  deliveryChargeInPaise: number;
  totalInPaise: number;
}

const CART_TTL_MS = 30 * 24 * 60 * 60 * 1000;

@Injectable()
export class CartService {
  private readonly authServiceUrl = process.env['AUTH_SERVICE_URL'] ?? 'http://localhost:4001';

  constructor(@InjectModel(Cart.name) private readonly cartModel: Model<CartDocument>) {}

  async resolveActor(req: Request): Promise<CartActor> {
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const res = await fetch(`${this.authServiceUrl}/api/v1/auth/me`, {
          headers: { authorization: authHeader },
          signal: AbortSignal.timeout(4000),
        });
        if (!res.ok) {
          throw new UnauthorizedException('Invalid or expired session');
        }
        const payload = (await res.json()) as { data?: { sub?: string } };
        if (payload.data?.sub) {
          return { userId: payload.data.sub };
        }
      } catch (err) {
        if (err instanceof UnauthorizedException) throw err;
        throw new UnauthorizedException('Unable to verify session');
      }
    }

    const guestId = String(req.headers['x-guest-session-id'] ?? '').trim();
    if (guestId) {
      return { guestSessionId: guestId };
    }

    return { guestSessionId: 'anonymous-guest' };
  }

  private buildFilter(actor: CartActor) {
    return actor.userId ? { userId: actor.userId } : { guestSessionId: actor.guestSessionId };
  }

  private async getOrCreateCart(actor: CartActor): Promise<CartDocument> {
    const filter = this.buildFilter(actor);
    let cart = await this.cartModel.findOne(filter);
    if (!cart) {
      cart = await this.cartModel.create({
        ...filter,
        items: [],
        expiresAt: new Date(Date.now() + CART_TTL_MS),
      });
    }
    return cart;
  }

  private toSummary(items: CartItem[]): CartSummaryResponse {
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    const subtotalInPaise = items.reduce(
      (sum, item) => sum + item.displayPriceInPaise * item.quantity,
      0,
    );
    const deliveryChargeInPaise = subtotalInPaise >= 49900 || subtotalInPaise === 0 ? 0 : 4900;
    return {
      items,
      itemCount,
      subtotalInPaise,
      deliveryChargeInPaise,
      totalInPaise: subtotalInPaise + deliveryChargeInPaise,
    };
  }

  async getCart(actor: CartActor): Promise<CartSummaryResponse> {
    const cart = await this.cartModel.findOne(this.buildFilter(actor)).lean();
    return this.toSummary(cart?.items ?? []);
  }

  async addItem(actor: CartActor, dto: AddCartItemDto): Promise<CartSummaryResponse> {
    const cart = await this.getOrCreateCart(actor);
    const existing = cart.items.find((item) => item.productId === dto.productId);
    if (existing) {
      existing.quantity = Math.min(10, existing.quantity + dto.quantity);
      existing.displayPriceInPaise = dto.displayPriceInPaise;
      if (dto.titleSnapshot) existing.titleSnapshot = dto.titleSnapshot;
      if (dto.imageSnapshot) existing.imageSnapshot = dto.imageSnapshot;
    } else {
      cart.items.push({
        productId: dto.productId,
        sku: dto.sku ?? `SKU-${dto.productId.toUpperCase()}`,
        sellerId: dto.sellerId ?? 'dmarket-verified-seller',
        quantity: Math.min(10, dto.quantity),
        displayPriceInPaise: dto.displayPriceInPaise,
        titleSnapshot: dto.titleSnapshot,
        imageSnapshot: dto.imageSnapshot,
      });
    }
    cart.expiresAt = new Date(Date.now() + CART_TTL_MS);
    cart.markModified('items');
    await cart.save();
    return this.toSummary(cart.items);
  }

  async updateItemQuantity(
    actor: CartActor,
    productId: string,
    quantity: number,
  ): Promise<CartSummaryResponse> {
    const cart = await this.getOrCreateCart(actor);
    if (quantity <= 0) {
      cart.items = cart.items.filter((item) => item.productId !== productId);
    } else {
      const target = cart.items.find((item) => item.productId === productId);
      if (target) {
        target.quantity = Math.min(10, quantity);
      }
    }
    cart.expiresAt = new Date(Date.now() + CART_TTL_MS);
    cart.markModified('items');
    await cart.save();
    return this.toSummary(cart.items);
  }

  async removeItem(actor: CartActor, productId: string): Promise<CartSummaryResponse> {
    return this.updateItemQuantity(actor, productId, 0);
  }

  async syncCart(actor: CartActor, items: AddCartItemDto[]): Promise<CartSummaryResponse> {
    const cart = await this.getOrCreateCart(actor);
    cart.items = items.map((dto) => ({
      productId: dto.productId,
      sku: dto.sku ?? `SKU-${dto.productId.toUpperCase()}`,
      sellerId: dto.sellerId ?? 'dmarket-verified-seller',
      quantity: Math.min(10, Math.max(1, dto.quantity)),
      displayPriceInPaise: dto.displayPriceInPaise,
      titleSnapshot: dto.titleSnapshot,
      imageSnapshot: dto.imageSnapshot,
    }));
    cart.expiresAt = new Date(Date.now() + CART_TTL_MS);
    cart.markModified('items');
    await cart.save();
    return this.toSummary(cart.items);
  }

  async clearCart(actor: CartActor): Promise<CartSummaryResponse> {
    const cart = await this.getOrCreateCart(actor);
    cart.items = [];
    cart.markModified('items');
    await cart.save();
    return this.toSummary([]);
  }
}
