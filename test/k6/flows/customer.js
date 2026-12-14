import { pickRandom, products, thinkTime, userForCurrentVu } from '../helpers/data.js';
import { getProfile, login } from '../helpers/auth.js';
import { getProduct } from '../helpers/catalog.js';
import { addToCart, clearCart, createOrder, getCart, getOrder, listOrders } from '../helpers/shop.js';
import { checkoutFlowDuration } from '../helpers/metrics.js';

/**
 * Jornada de um cliente JÁ CADASTRADO (modelo fechado `customer_closed`).
 * Credenciais e produtos vêm de arquivos externos (Data Driven Test).
 * login -> perfil -> carrinho -> pedido -> consulta do pedido -> histórico
 */
export function customerFlow() {
  const started = Date.now();
  const user = userForCurrentVu(); // linha do users.json
  const item = pickRandom(products); // linha do products.json

  const token = login(user.email, user.password);
  if (!token) return; // sem token não há como seguir a jornada
  thinkTime();

  getProfile(token, user.email);
  clearCart(token);
  thinkTime();

  getProduct(item.productId);
  thinkTime();

  addToCart(token, item.productId, item.quantity);
  getCart(token);
  thinkTime();

  const orderId = createOrder(token); // id do pedido é reaproveitado abaixo
  thinkTime();

  if (orderId) getOrder(token, orderId);
  listOrders(token);
  thinkTime();

  checkoutFlowDuration.add(Date.now() - started, { flow: 'customer_journey' });
}
