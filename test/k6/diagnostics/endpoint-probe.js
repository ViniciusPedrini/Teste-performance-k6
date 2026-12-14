// ---------------------------------------------------------------------------
// SONDA DE ENDPOINTS (apoio ao BÔNUS)
//
// Isola cada endpoint suspeito e o submete a degraus de throughput (modelo ABERTO,
// constant-arrival-rate). Cada degrau recebe a tag `load:<req/s>`, então o resumo
// final mostra latência média / p95 / % de erros de cada endpoint POR NÍVEL DE CARGA.
// Assim é possível provar em qual patamar de req/s cada endpoint passa a violar o SLO.
//
// Uso (a partir de test/k6):
//   k6 run diagnostics/endpoint-probe.js
//   k6 run -e PROBE_LEVELS=5,25,60,120 -e PROBE_STEP_SECONDS=15 diagnostics/endpoint-probe.js
// ---------------------------------------------------------------------------
import { ENV } from '../config/env.js';
import { api } from '../helpers/http.js';
import { login } from '../helpers/auth.js';
import { catalogQueries, pickRandom, products, users } from '../helpers/data.js';
import { listProducts, searchProducts } from '../helpers/catalog.js';
import { addToCart, createOrder, listOrders } from '../helpers/shop.js';
import { fail, sleep } from 'k6';
import exec from 'k6/execution';

const LEVELS = (__ENV.PROBE_LEVELS || '5,25,50,80,120').split(',').map(Number); // req/s TOTAIS
const STEP = Number(__ENV.PROBE_STEP_SECONDS || 12);
const GAP = 3; // segundos entre degraus (a janela de 1s da API zera)

// Endpoints suspeitos e quantas requests cada iteração dispara
const TARGETS = {
  products_list: { exec: 'probeProductsList', reqsPerIteration: 1 },
  search_products: { exec: 'probeSearch', reqsPerIteration: 1 },
  orders_list: { exec: 'probeOrdersList', reqsPerIteration: 1 },
  orders_create: { exec: 'probeOrdersCreate', reqsPerIteration: 2 }, // cart_add + orders_create
};

function buildScenarios() {
  const scenarios = {};
  const thresholds = {};
  let offset = 0;
  for (const [endpoint, t] of Object.entries(TARGETS)) {
    for (const level of LEVELS) {
      const iterationsPerSecond = Math.max(1, Math.round(level / t.reqsPerIteration));
      scenarios[`${endpoint}_${level}rps`] = {
        executor: 'constant-arrival-rate',
        exec: t.exec,
        rate: iterationsPerSecond,
        timeUnit: '1s',
        duration: `${STEP}s`,
        startTime: `${offset}s`,
        preAllocatedVUs: 50,
        maxVUs: 600,
        gracefulStop: '5s',
        tags: { probe: endpoint, load: String(level) },
      };
      thresholds[`http_req_duration{endpoint:${endpoint},load:${level}}`] = [`avg<${ENV.SLO_AVG_MS}`];
      thresholds[`app_errors{endpoint:${endpoint},load:${level}}`] = [`rate<${ENV.SLO_ERROR_RATE}`];
      offset += STEP + GAP;
    }
  }
  return { scenarios, thresholds };
}

const built = buildScenarios();
export const options = {
  scenarios: built.scenarios,
  thresholds: built.thresholds,
  summaryTrendStats: ['count', 'avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

export function setup() {
  const status = api('GET', '/status', { endpoint: 'status' });
  if (status.status !== 200) fail(`API indisponível em ${ENV.BASE_URL}`);
  // 1 token por usuário da massa de dados (cada iteração usa um carrinho diferente)
  const tokens = users.map((u) => login(u.email, u.password)).filter(Boolean);
  if (!tokens.length) fail('Nenhum login válido no setup()');
  // Os logins acima geram um pico de req/s: espera a janela de 1s da API zerar antes do 1º degrau
  sleep(3);
  return { tokens };
}

const tokenFor = (data, i) => data.tokens[i % data.tokens.length];

export function probeProductsList() {
  listProducts(pickRandom(catalogQueries));
}
export function probeSearch() {
  searchProducts(pickRandom(catalogQueries));
}
export function probeOrdersList(data) {
  listOrders(tokenFor(data, exec.scenario.iterationInTest));
}
export function probeOrdersCreate(data) {
  const token = tokenFor(data, exec.scenario.iterationInTest);
  const item = pickRandom(products);
  addToCart(token, item.productId, 1);
  createOrder(token);
}

// ---------------------------------------------------------------------------
// Resumo: tabela endpoint x nível de carga
// ---------------------------------------------------------------------------
const v = (m) => (m ? m.values || m : null);
const f = (n) => (typeof n === 'number' ? n.toFixed(1) : '-');

export function handleSummary(data) {
  const rows = [];
  for (const endpoint of Object.keys(TARGETS)) {
    for (const level of LEVELS) {
      const dur = v(data.metrics[`http_req_duration{endpoint:${endpoint},load:${level}}`]);
      const err = v(data.metrics[`app_errors{endpoint:${endpoint},load:${level}}`]);
      if (!dur) continue;
      const errRate = err ? err.rate : 0;
      const bad = dur.avg > ENV.SLO_AVG_MS || errRate > ENV.SLO_ERROR_RATE;
      rows.push({ endpoint, level, reqs: dur.count, avg: dur.avg, p95: dur['p(95)'], max: dur.max, errRate, bad });
    }
  }

  const md = [
    '# Sonda de endpoints: métricas por nível de carga',
    '',
    `SLO: média <= ${ENV.SLO_AVG_MS} ms e erros da aplicação <= ${(ENV.SLO_ERROR_RATE * 100).toFixed(0)}%. ` +
      '"Carga" = requests/s totais aplicados à API durante o degrau.',
    '',
    '| Endpoint | Carga (req/s) | Requests medidas | Média (ms) | p95 (ms) | Máx (ms) | Erros 5xx | SLO |',
    '|---|---:|---:|---:|---:|---:|---:|---|',
    ...rows.map(
      (r) =>
        `| ${r.endpoint} | ${r.level} | ${r.reqs} | ${f(r.avg)} | ${f(r.p95)} | ${f(r.max)} | ${(r.errRate * 100).toFixed(1)}% | ${
          r.bad ? 'VIOLA' : 'ok'
        } |`,
    ),
  ].join('\n');

  return {
    stdout: `\n${md}\n`,
    'reports/probe-summary.md': md + '\n',
    'reports/probe-summary.json': JSON.stringify(data, null, 2),
  };
}
