import { pickRandom, products, thinkTime, uniqueUser } from '../helpers/data.js';
import { getProfile, login, register } from '../helpers/auth.js';
import { addToCart, createOrder, getOrder } from '../helpers/shop.js';
import { checkoutFlowDuration } from '../helpers/metrics.js';
import { hasStatus } from '../helpers/http.js';

/**
 * Novo cliente: cadastro com dados ÚNICOS gerados em runtime + primeira compra.
 * Usado no cenário de MODELO ABERTO `signup_open`.
 * register -> login (token) -> perfil -> carrinho -> pedido -> consulta do pedido
 */
export function signupFlow(data) {
  const started = Date.now();
  const user = uniqueUser(data.runId); // e-mail/nome nunca se repetem
  const item = pickRandom(products);

  const created = register(user);
  if (!hasStatus(201)(created)) return; // sem cadastro não há login
  thinkTime();

  const token = login(user.email, user.password); // credenciais do cadastro acima
  if (!token) return;
  getProfile(token, user.email);
  thinkTime();

  addToCart(token, item.productId, item.quantity);
  thinkTime();

  const orderId = createOrder(token);
  if (orderId) getOrder(token, orderId);

  checkoutFlowDuration.add(Date.now() - started, { flow: 'signup_and_buy' });
}
