import { Counter, Gauge, Rate, Trend } from 'k6/metrics';

// ---------------------------------------------------------------------------
// MÉTRICAS CUSTOMIZADAS
// ---------------------------------------------------------------------------

// Rate  -> % de respostas que foram erro DA APLICAÇÃO (5xx ou timeout/conexão).
//          Erros 4xx causados por request inválida do teste não entram aqui.
export const appErrors = new Rate('app_errors');

// Counter -> contadores de negócio / de erros de cliente
export const clientErrors = new Counter('client_errors'); // 4xx (erro do teste)
export const usersRegistered = new Counter('users_registered');
export const productsCreated = new Counter('products_created');
export const cartItemsAdded = new Counter('cart_items_added');
export const ordersCreated = new Counter('orders_created');

// Rate -> sucesso na criação de pedidos (tentativas x pedidos criados)
export const orderSuccessRate = new Rate('order_success_rate');

// Trend -> distribuição de valores (min/avg/med/p90/p95/max)
export const checkoutFlowDuration = new Trend('checkout_flow_duration', true);
export const browseFlowDuration = new Trend('browse_flow_duration', true);
export const orderValue = new Trend('order_value');

// Gauge -> último valor observado
export const lastOrderTotal = new Gauge('last_order_total');
