import { InventoryController } from './modules/stock/inventory.controller';

describe('InventoryController', () => {
  it('returns service metadata', () => {
    expect(new InventoryController().status().data.service).toBe('inventory-service');
  });
});
