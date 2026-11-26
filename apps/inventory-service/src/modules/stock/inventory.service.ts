import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { InventoryItem, type InventoryItemDocument } from './inventory.schema';

@Injectable()
export class InventoryService {
  constructor(
    @InjectModel(InventoryItem.name) private readonly inventoryModel: Model<InventoryItemDocument>,
  ) {}

  /**
   * Concurrency-safe atomic stock reservation using conditional update ($gte).
   */
  async reserveStock(sku: string, quantity: number) {
    const updated = await this.inventoryModel.findOneAndUpdate(
      { sku, availableQuantity: { $gte: quantity } },
      { $inc: { availableQuantity: -quantity, reservedQuantity: quantity } },
      { new: true },
    );

    if (!updated) {
      throw new ConflictException(`Insufficient stock for SKU ${sku}`);
    }
    return updated;
  }
}
