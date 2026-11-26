import { SearchController } from './modules/search/search.controller';

describe('SearchController', () => {
  it('returns search abstraction response', () => {
    expect(new SearchController().search('headphones').data.engine).toBe('mongodb-index');
  });
});
