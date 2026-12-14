// Nomes lógicos dos endpoints. Cada request recebe a tag `endpoint:<nome>`.
// Isso evita alta cardinalidade (URLs com IDs) e permite criar thresholds e
// métricas POR endpoint (ex.: http_req_duration{endpoint:products_list}).
export const ENDPOINTS = {
  status: 'GET /status',
  register: 'POST /auth/register',
  login: 'POST /auth/login',
  me: 'GET /users/me',
  categories: 'GET /categories',
  products_list: 'GET /products',
  product_detail: 'GET /products/:id',
  product_stock: 'GET /products/:id/stock',
  search_products: 'GET /search/products',
  product_create: 'POST /products',
  product_update: 'PATCH /products/:id',
  cart_clear: 'DELETE /cart',
  cart_add: 'POST /cart/items',
  cart_get: 'GET /cart',
  orders_create: 'POST /orders',
  orders_list: 'GET /orders',
  order_detail: 'GET /orders/:id',
};
