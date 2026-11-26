import { CatalogController } from './modules/products/catalog.controller';

describe('CatalogController', () => {
  it('returns paginated empty list foundation', () => {
    const controller = new CatalogController();
    const res = controller.listProductsPlaceholder();
    expect(res.success).toBe(true);
    expect(res.data).toEqual([]);
  });
});
