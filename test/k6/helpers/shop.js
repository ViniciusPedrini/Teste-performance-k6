import { api, hasStatus, isJson, jsonBody, verify } from './http.js';
import {
  cartItemsAdded,
  lastOrderTotal,
  ordersCreated,
  orderSuccessRate,
  orderValue,
} from './metrics.js';

/** DELETE /cart: garante um carrinho vazio no início da jornada (evita 409/400 causados pelo teste) */
export function clearCart(token) {
  const res = api('DELETE', '/cart', { endpoint: 'cart_clear', token, expected: [204] });
  verify(res, 'cart_clear', { 'cart_clear: status 204': hasStatus(204) });
  return res;
}

/** POST /cart/items */
export function addToCart(token, productId, quantity) {
  const res = api('POST', '/cart/items', {
    endpoint: 'cart_add',
    token,
    body: { productId, quantity },
    expected: [201],
  });
  const ok = verify(res, 'cart_add', {
    'cart_add: status 201': hasStatus(201),
    'cart_add: item presente no carrinho': (r) => {
      const body = jsonBody(r);
      return !!body && Array.isArray(body.items) && body.items.some((i) => i.productId === productId);
    },
  });
  if (ok) cartItemsAdded.add(1);
  return res;
}

/** GET /cart */
export function getCart(token) {
  const res = api('GET', '/cart', { endpoint: 'cart_get', token });
  verify(res, 'cart_get', {
    'cart_get: status 200': hasStatus(200),
    'cart_get: possui itens': (r) => {
      const body = jsonBody(r);
      return !!body && Array.isArray(body.items) && body.items.length > 0;
    },
  });
  return res;
}

/**
 * POST /orders -> devolve o id do pedido criado (ou null).
 * O id é reaproveitado no GET /orders/:id.
 */
export function createOrder(token) {
  const res = api('POST', '/orders', { endpoint: 'orders_create', token, expected: [201] });
  const ok = verify(res, 'orders_create', {
    'orders_create: status 201': hasStatus(201),
    'orders_create: pedido PENDING com total > 0': (r) => {
      const body = jsonBody(r);
      return !!body && body.status === 'PENDING' && body.total > 0;
    },
  });

  orderSuccessRate.add(ok);
  const body = jsonBody(res);
  if (ok && body) {
    ordersCreated.add(1);
    orderValue.add(body.total);
    lastOrderTotal.add(body.total);
    return body.id;
  }
  return null;
}

/** GET /orders/:id */
export function getOrder(token, orderId) {
  const res = api('GET', `/orders/${orderId}`, { endpoint: 'order_detail', token });
  verify(res, 'order_detail', {
    'order_detail: status 200': hasStatus(200),
    'order_detail: id confere': (r) => {
      const body = jsonBody(r);
      return !!body && body.id === orderId;
    },
  });
  return res;
}

/** GET /orders */
export function listOrders(token) {
  const res = api('GET', '/orders', { endpoint: 'orders_list', token });
  verify(res, 'orders_list', {
    'orders_list: status 200': hasStatus(200),
    'orders_list: resposta é JSON': isJson,
    'orders_list: possui array items': (r) => {
      const body = jsonBody(r);
      return !!body && Array.isArray(body.items);
    },
  });
  return res;
}
