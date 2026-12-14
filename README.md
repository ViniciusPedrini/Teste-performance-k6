# Teste de Performance com k6 — E-commerce Performance Lab API

Teste de carga com [k6](https://grafana.com/docs/k6/latest/) para a API
[`tiagotaq/ecommerce_performance_lab_api`](https://github.com/tiagotaq/ecommerce_performance_lab_api).
O código da API está em [`api/`](api), sem alterações. Os testes estão em `test/k6`.

```
.
├── api/                     # API alvo (Node.js + Express, em memória)
├── test/k6/
│   ├── main.js              # options, setup, cenários, resumo
│   ├── run.sh               # roda o teste e exporta o dashboard HTML
│   ├── config/              # env, endpoints, scenarios, thresholds
│   ├── flows/               # browse, customer, signup, admin
│   ├── helpers/             # http, auth, catalog, shop, data, metrics
│   ├── data/                # users.json, products.json, catalog-queries.json
│   ├── diagnostics/         # sonda por nível de carga e reprodução com curl
│   └── reports/             # web-dashboard.html e resumos da execução
└── docs/EVIDENCIAS.md       # endpoints fora do SLO
```

## Como executar

Pré-requisitos: Node.js 18+ e k6 (`brew install k6`).

```bash
# terminal 1 — deixa a API no ar
cd api && npm install && npm start

# terminal 2
cd test/k6
./run.sh smoke     # 1 iteração de cada fluxo (~10 s)
./run.sh           # carga completa (~8 min); dashboard em reports/web-dashboard.html
```

O dashboard ao vivo fica em <http://localhost:5665>. O teste da carga completa termina com **código 99**: os thresholds do SLO (média ≤ 400 ms e erros ≤ 1%) são violados de propósito por endpoints da API. Detalhes em [docs/EVIDENCIAS.md](docs/EVIDENCIAS.md).

| Variável | Padrão | Descrição |
|---|---|---|
| `BASE_URL` | `http://localhost:3000` | URL da API |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@ecommerce.local` / `123456` | admin usado no `setup()` |
| `TEST_TYPE` | `load` | `smoke` = 1 iteração por fluxo |
| `RUN_MODE` | `sequential` | `parallel` roda todos os cenários juntos |
| `SCENARIOS` | todos | `browse_closed,customer_closed,signup_open,admin_open` |
| `PEAK_VUS` | `120` | pico de VUs do modelo fechado (`customer_closed` usa no máximo 60, um por linha de `users.json`) |
| `PEAK_RATE` | `15` | pico de iterações/s do modelo aberto |
| `THINK_TIME_MIN` / `THINK_TIME_MAX` | `0.5` / `1.5` | think time em segundos |
| `SLO_AVG_MS` / `SLO_ERROR_RATE` | `400` / `0.01` | SLO dos thresholds |

Exemplo: `k6 run -e SCENARIOS=browse_closed -e PEAK_VUS=30 main.js`

## Cenários

| Cenário | Modelo | Executor | Fluxo |
|---|---|---|---|
| `browse_closed` | Fechado | `ramping-vus` | categorias → listagem → detalhe → estoque → busca |
| `customer_closed` | Fechado | `ramping-vus` | login (arquivo) → perfil → carrinho → pedido |
| `signup_open` | Aberto | `ramping-arrival-rate` | cadastro único → login → carrinho → pedido |
| `admin_open` | Aberto | `constant-arrival-rate` | cria produto → atualiza preço → consulta |

No modo `sequential` há 20 s entre cenários. A API degrada pelo total de req/s do último segundo; a pausa evita que um cenário contamine o seguinte.

## Onde cada conceito foi aplicado

### 1. Rampup e Rampdown (stages)
`test/k6/config/scenarios.js`, em `SHAPES`. Cada par é `[duração em segundos, fração do pico]` e vira um `stage`. O último stage desce a carga até 0.

```js
browse_closed: [[20, 0.15], [40, 0.5], [40, 1], [40, 1], [20, 0]],
```

### 2. Think Time (sleep)
`thinkTime()` em `test/k6/helpers/data.js` chama `sleep()` com um valor aleatório entre `THINK_TIME_MIN` e `THINK_TIME_MAX`. Os quatro fluxos em `flows/` chamam essa função entre uma ação e outra.

### 3. Checks
`verify()` em `helpers/http.js` chama `check()` com a tag `endpoint`. Cada request valida status e campos do corpo, por exemplo o JWT em `helpers/auth.js`:

```js
verify(res, 'login', {
  'login: status 200': hasStatus(200),
  'login: retorna token JWT': (r) => jsonBody(r).token.split('.').length === 3,
});
```

### 4. Thresholds
`buildThresholds()` em `test/k6/config/thresholds.js`, aplicado em `options.thresholds` de `main.js`.

- Globais: `http_req_duration` com `avg<400`, `http_req_failed` e `app_errors` com `rate<0.01`, `checks` com `rate>0.95`.
- Por endpoint, em loop sobre `config/endpoints.js`: `http_req_duration{endpoint:products_list}` e `app_errors{endpoint:products_list}`.
- De negócio: `order_success_rate` com `rate>0.99` e `checkout_flow_duration` com `p(95)<8000`.

### 5. Geração dinâmica de dados únicos
`uniqueUser()` e `uniqueProduct()` em `helpers/data.js`. O sufixo junta o `runId` do `setup()`, o id do VU, o número da iteração e bytes aleatórios (`k6/crypto`). Usado no cadastro de `flows/signup.js` e `flows/admin.js`, para a API não responder `409` de e-mail ou nome repetido.

### 6. Reaproveitamento de dados de outra request
- O token de `login()` (`helpers/auth.js`) vai no header `Authorization` das rotas protegidas.
- `flows/browse.js` usa o `id` devolvido por `GET /products` em `GET /products/:id` e `/stock`.
- `flows/admin.js` usa o `id` de `POST /products` no `PATCH` e no `GET`.
- `createOrder()` (`helpers/shop.js`) devolve o `id` do pedido para `GET /orders/:id`.
- `flows/signup.js` faz login com o e-mail e a senha recém-cadastrados.

### 7. Variáveis de ambiente
`test/k6/config/env.js` lê `__ENV` e define o padrão de cada chave da tabela acima. Exemplo: `k6 run -e BASE_URL=http://localhost:3000 -e PEAK_VUS=100 main.js`.

### 8. Massa de dados externa com SharedArray
`helpers/data.js` carrega os JSON de `test/k6/data/` uma vez e compartilha entre os VUs:

```js
export const users = new SharedArray('users', () => JSON.parse(open('../data/users.json')));
```

`users.json` (60 clientes) alimenta `flows/customer.js`, `products.json` o item do carrinho e `catalog-queries.json` os filtros de `flows/browse.js`.

### 9. Função `setup`
`setup()` em `test/k6/main.js` roda uma vez: confirma que a API responde, faz login do admin e lista as categorias. Devolve `{ runId, adminToken, categoryIds }` para `signupOpen` e `adminOpen`. Se a API estiver fora, `fail()` aborta o teste. `teardown()` só registra o fim da execução.

### 10. Métricas customizadas
Definidas em `test/k6/helpers/metrics.js` e preenchidas em `api()`, `shop.js` e nos fluxos:

| Tipo | Métrica | Uso |
|---|---|---|
| `Rate` | `app_errors` | 5xx ou timeout, com tag `endpoint` (SLO de erros) |
| `Rate` | `order_success_rate` | pedidos criados / tentativas |
| `Counter` | `orders_created`, `users_registered`, `products_created`, `cart_items_added`, `client_errors` | totais de negócio e erros 4xx |
| `Trend` | `checkout_flow_duration`, `browse_flow_duration`, `order_value` | duração das jornadas e valor do pedido |
| `Gauge` | `last_order_total` | total do último pedido |

### 11. Modelo fechado (VUs)
`browse_closed` e `customer_closed` em `config/scenarios.js` usam `ramping-vus`. A carga é o número de usuários (`PEAK_VUS`). Cada VU só inicia outra iteração depois de terminar a anterior: se a API ficar lenta, o throughput cai.

### 12. Modelo aberto (throughput)
`signup_open` usa `ramping-arrival-rate` (até `PEAK_RATE` iterações/s). `admin_open` usa `constant-arrival-rate` (2 iterações/s por 60 s). O k6 inicia iterações nesse ritmo mesmo quando a resposta demora.

### 13. Modularização
`config/` guarda ambiente, cenários, thresholds e endpoints. `flows/` guarda uma jornada por arquivo. `helpers/` guarda HTTP, auth, catálogo, carrinho, dados e métricas. `main.js` só monta `options`, `setup` e as funções `exec`. `login()`, por exemplo, é usado pelo `setup`, por `customer` e por `signup`.

## Bônus

Quatro endpoints ficam fora do SLO: `GET /products` e `GET /search/products` (latência) e `POST /orders` e `GET /orders` (erros 503). Evidências em [docs/EVIDENCIAS.md](docs/EVIDENCIAS.md). Para repetir a sonda e o curl:

```bash
cd test/k6
k6 run diagnostics/endpoint-probe.js    # ~5 min, degraus de 5 a 120 req/s
./diagnostics/curl-evidence.sh
```

O HTML da execução completa está em `test/k6/reports/web-dashboard.html`.

`api/` entrou neste repositório porque o exercício pede o código da API junto dos testes. Num projeto real, `test/k6` ficaria separado e apontaria para a API só por `BASE_URL`.
