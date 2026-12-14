import { api, hasStatus, isJson, jsonBody, verify } from './http.js';

const isPage = (r) => {
  const b = jsonBody(r);
  return !!b && Array.isArray(b.items) && typeof b.total === 'number';
};

/** GET /categories */
export function listCategories() {
  const res = api('GET', '/categories', { endpoint: 'categories' });
  verify(res, 'categories', {
    'categories: status 200': hasStatus(200),
    'categories: lista não vazia': (r) => {
      const b = jsonBody(r);
      return !!b && Array.isArray(b.items) && b.items.length > 0;
    },
  });
  return res;
}

/** GET /products com filtros vindos da massa de dados */
export function listProducts(q) {
  const res = api('GET', '/products', {
    endpoint: 'products_list',
    query: {
      category: q.category,
      minPrice: q.minPrice,
      maxPrice: q.maxPrice,
      page: q.page,
      limit: q.limit,
    },
  });
  verify(res, 'products_list', {
    'products_list: status 200': hasStatus(200),
    'products_list: resposta é JSON': isJson,
    'products_list: página válida (items/total)': isPage,
    'products_list: respeita o limit': (r) => {
      const b = jsonBody(r);
      return !!b && b.items.length <= q.limit;
    },
  });
  return res;
}

/** GET /products/:id */
export function getProduct(id) {
  const res = api('GET', `/products/${id}`, { endpoint: 'product_detail' });
  verify(res, 'product_detail', {
    'product_detail: status 200': hasStatus(200),
    'product_detail: id confere': (r) => {
      const b = jsonBody(r);
      return !!b && b.id === id;
    },
  });
  return res;
}

/** GET /products/:id/stock */
export function getStock(id) {
  const res = api('GET', `/products/${id}/stock`, { endpoint: 'product_stock' });
  verify(res, 'product_stock', {
    'product_stock: status 200': hasStatus(200),
    'product_stock: estoque numérico': (r) => {
      const b = jsonBody(r);
      return !!b && typeof b.stock === 'number';
    },
  });
  return res;
}

/** GET /search/products */
export function searchProducts(q) {
  const res = api('GET', '/search/products', {
    endpoint: 'search_products',
    query: { q: q.term, category: q.category, page: 1, limit: q.limit },
  });
  verify(res, 'search_products', {
    'search_products: status 200': hasStatus(200),
    'search_products: página válida (items/total)': isPage,
  });
  return res;
}
