# Evidências — endpoints fora do SLO

SLO de todos os endpoints: latência média ≤ **400 ms** e erros da aplicação (HTTP 5xx ou timeout) ≤ **1%**. Erros 4xx do próprio teste entram em `client_errors` e não nesse SLO.

A execução completa (`./run.sh`, ~8 min, 18.940 requests) encontrou **4 endpoints** fora do SLO. Os outros ficaram entre 1 e 60 ms, com 0% de erro 5xx. Números desta execução: `test/k6/reports/endpoint-summary.md`.

| Endpoint | Violação | Medido | Quando aparece |
|---|---|---|---|
| `GET /products` | latência | média **779 ms**, p95 **2,5 s** | sobe em degraus conforme os req/s |
| `GET /search/products` | latência | média **1.193 ms**, p95 **2,0 s** | salta para ~2 s acima de ~60 req/s |
| `POST /orders` | erros | **87,7%** de HTTP 503 | ~90% de falha acima de ~10 req/s |
| `GET /orders` | erros | **24,4%** de HTTP 503 | cresce com a carga (0% → 14% → 30% → 77%) |

Thresholds que falharam (35 passaram, 8 falharam):

```
FAIL  http_req_duration{endpoint:products_list}    avg<400
FAIL  http_req_duration{endpoint:search_products}  avg<400
FAIL  app_errors{endpoint:orders_create}           rate<0.01
FAIL  app_errors{endpoint:orders_list}             rate<0.01
FAIL  order_success_rate  rate>0.99      (12% dos pedidos foram criados)
FAIL  app_errors / http_req_failed / checks
```

![Web dashboard do k6](img/dashboard-overview.png)

No dashboard (`test/k6/reports/web-dashboard.html`), `browse_closed` leva a duração até ~2,5 s (`GET /products` e `GET /search/products`) e a taxa de requests cai, porque o modelo fechado espera a resposta. Em `customer_closed` e `signup_open`, a taxa de falha sobe com os 503 de `POST /orders` e `GET /orders`.

## Sonda: um endpoint por vez, por nível de carga

`test/k6/diagnostics/endpoint-probe.js` aplica 5, 25, 50, 80 e 120 req/s (`constant-arrival-rate`, 12 s por degrau). A tag `load` separa as métricas. Tabela gerada em `reports/probe-summary.md`.

| Endpoint | req/s | Média (ms) | Erros 5xx | SLO |
|---|---:|---:|---:|---|
| GET /products | 5 / 25 / 50 | 53 / 53 / 194 | 0% | ok |
| GET /products | 80 / 120 | **759 / 1.652** | 0% | viola |
| GET /search/products | 5 / 25 / 50 | ~53 | 0% | ok |
| GET /search/products | 80 / 120 | **1.604 / 1.902** | 0% | viola |
| GET /orders | 5 / 25 | ~53 | 0% | ok |
| GET /orders | 50 / 80 / 120 | ~52 | **14% / 30% / 77%** | viola |
| POST /orders | 5 | 52 | 0% | ok |
| POST /orders | 25 a 120 | ~52 | **85% a 90%** | viola |

`GET /products` piora aos poucos. `GET /search/products` dispara entre 50 e 80 req/s. `GET /orders` aumenta o percentual de 503 junto com a carga. `POST /orders` passa de 0% para ~90% já em 25 req/s. Nas mesmas condições, `GET /categories` e `GET /products/:id` continuam em 1–2 ms.

## Request feita pelo teste

```js
// helpers/catalog.js
api('GET', '/products', { endpoint: 'products_list', query: { category, minPrice, maxPrice, page, limit } });
api('GET', '/search/products', { endpoint: 'search_products', query: { q, category, page: 1, limit } });

// helpers/shop.js — token vem do login
api('POST', '/orders', { endpoint: 'orders_create', token, expected: [201] });
api('GET', '/orders', { endpoint: 'orders_list', token });
```

```bash
curl 'http://localhost:3000/products?category=Computers&minPrice=500&maxPrice=5000&page=1&limit=10'
curl 'http://localhost:3000/search/products?q=Notebook&category=Electronics&limit=10'
curl http://localhost:3000/orders -H "Authorization: Bearer $TOKEN"
curl -X POST http://localhost:3000/orders -H "Authorization: Bearer $TOKEN"
```

Com carga, `POST /orders` e `GET /orders` respondem `503` e `{"error":"Falha temporária ao processar a solicitação"}`.

`diagnostics/curl-evidence.sh` repete a mesma request em repouso e com ~150 req/s de fundo (`reports/curl-evidence.txt`):

```
EM REPOUSO                          SOB CARGA
GET /products          200  0,054s   200  2,501s
GET /search/products   200  0,057s   200  2,002s
GET /orders            200  0,054s   503  0,051s
POST /orders           201  0,054s   503
```

## Causa no código da API

A API conta as requests do último segundo e, nesses quatro endpoints, chama `applyProfile` (`api/src/app.js` e `api/src/utils/performance.js`):

```js
app.get('/products',        ... applyProfile('gradual-latency') ...);  // 50 → 200 → 800 → 2500 ms
app.get('/search/products', ... applyProfile('abrupt-latency') ...);   // 50 ms, ou 2000 ms acima de 60 req/s
app.get('/orders',          ... applyProfile('gradual-errors') ...);   // 0% → 15% → 30% → 80% de 503
app.post('/orders',         ... applyProfile('abrupt-errors') ...);    // 0%, ou ~90% de 503 acima de 10 req/s
```

Os patamares medidos na sonda coincidem com esses limites. O mesmo comportamento aparece sem ler o código, pelos thresholds `{endpoint:...}` e pela sonda.

```bash
cd api && npm start                              # reinicie a API antes de cada execução
cd test/k6 && ./run.sh
cd test/k6 && k6 run diagnostics/endpoint-probe.js
cd test/k6 && ./diagnostics/curl-evidence.sh
```
