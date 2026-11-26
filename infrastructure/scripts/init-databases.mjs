// Local MongoDB replica set & logical database initialization script.
// Run with: mongosh mongodb://localhost:27017 --file infrastructure/scripts/init-databases.mjs
const databases = [
  'DMarket_auth',
  'DMarket_users',
  'DMarket_sellers',
  'DMarket_catalog',
  'DMarket_inventory',
  'DMarket_carts',
  'DMarket_orders',
  'DMarket_payments',
  'DMarket_promotions',
  'DMarket_shipping',
  'DMarket_notifications',
  'DMarket_reviews',
  'DMarket_search',
  'DMarket_media',
];
console.log('Target logical databases:', databases.join(', '));
