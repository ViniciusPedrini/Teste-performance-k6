import { pickRandom, thinkTime, uniqueProduct } from '../helpers/data.js';
import { api, hasStatus, jsonBody, verify } from '../helpers/http.js';
import { getProduct } from '../helpers/catalog.js';
import { productsCreated } from '../helpers/metrics.js';

/**
 * Administração de catálogo (modelo aberto `admin_open`).
 * Usa o token de admin gerado UMA vez no setup() e recebido via parâmetro `data`.
 * cria produto único -> atualiza preço -> consulta
 */
export function adminFlow(data) {
  const token = data.adminToken; // token vindo do setup()
  const payload = uniqueProduct(data.runId, pickRandom(data.categoryIds));

  const created = api('POST', '/products', {
    endpoint: 'product_create',
    token,
    body: payload,
    expected: [201],
  });
  const ok = verify(created, 'product_create', {
    'product_create: status 201': hasStatus(201),
    'product_create: nome retornado confere': (r) => {
      const b = jsonBody(r);
      return !!b && b.name === payload.name;
    },
  });
  if (!ok) return;
  productsCreated.add(1);
  thinkTime();

  const productId = jsonBody(created).id; // id reaproveitado no PATCH e no GET

  const newPrice = Number((payload.price * 1.1).toFixed(2));
  const updated = api('PATCH', `/products/${productId}`, {
    endpoint: 'product_update',
    token,
    body: { price: newPrice },
  });
  verify(updated, 'product_update', {
    'product_update: status 200': hasStatus(200),
    'product_update: preço atualizado': (r) => {
      const b = jsonBody(r);
      return !!b && b.price === newPrice;
    },
  });
  thinkTime();

  getProduct(productId);
}
