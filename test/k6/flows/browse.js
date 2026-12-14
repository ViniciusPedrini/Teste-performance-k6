import { catalogQueries, pickRandom, products, thinkTime } from '../helpers/data.js';
import { jsonBody } from '../helpers/http.js';
import { getProduct, getStock, listCategories, listProducts, searchProducts } from '../helpers/catalog.js';
import { browseFlowDuration } from '../helpers/metrics.js';

/**
 * Fluxo de navegação (anônimo): categorias -> listagem filtrada -> detalhe -> estoque -> busca.
 * Usado no cenário de MODELO FECHADO `browse_closed`.
 */
export function browseFlow() {
  const started = Date.now();
  const query = pickRandom(catalogQueries); // massa de dados (arquivo externo)

  listCategories();
  thinkTime();

  const list = listProducts(query);
  thinkTime();

  // Reaproveitamento de dados: o id do produto vem da resposta da listagem
  const body = jsonBody(list);
  const productId =
    body && body.items && body.items.length ? pickRandom(body.items).id : pickRandom(products).productId;

  getProduct(productId);
  thinkTime();
  getStock(productId);
  thinkTime();

  searchProducts(query);
  thinkTime();

  browseFlowDuration.add(Date.now() - started);
}
