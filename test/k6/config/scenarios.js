import { ENV } from './env.js';

// ---------------------------------------------------------------------------
// CENÁRIOS DE CARGA
//
// MODELO FECHADO  (executor ramping-vus):
//   a carga é definida pela quantidade de usuários virtuais (VUs). Cada VU só
//   inicia uma nova iteração depois de terminar a anterior; se a API ficar
//   lenta, o throughput CAI (os VUs ficam presos esperando resposta).
//
// MODELO ABERTO   (executors ramping-arrival-rate / constant-arrival-rate):
//   a carga é definida por throughput (iterações/segundo), independente do
//   tempo de resposta. Se a API ficar lenta, o k6 continua iniciando novas
//   iterações no mesmo ritmo (como acontece com usuários reais na internet).
//
// RAMP-UP / RAMP-DOWN: definidos em `stages` (sobe, mantém e desce a carga).
// ---------------------------------------------------------------------------

// Cada VU do cenário customer_closed usa uma linha distinta de data/users.json (60 usuários)
const USERS_IN_FILE = 60;
const GAP_SECONDS = 20; // pausa entre cenários no modo sequencial (janela de 1s da API zera)

// stage = [duração em segundos, fração do pico]
const sec = (s) => `${s}s`;
const closedStages = (peak, shape) =>
  shape.map(([d, f]) => ({ duration: sec(d), target: Math.max(1, Math.round(peak * f)) }));
const openStages = (peak, shape) =>
  shape.map(([d, f]) => ({ duration: sec(d), target: Math.max(1, Math.round(peak * f)) }));
const total = (shape) => shape.reduce((acc, [d]) => acc + d, 0);

// Formato das rampas (duração, fração do pico)
const SHAPES = {
  // ramp-up em 3 degraus -> patamar -> ramp-down
  browse_closed: [[20, 0.15], [40, 0.5], [40, 1], [40, 1], [20, 0]],
  customer_closed: [[20, 0.3], [30, 1], [30, 1], [20, 0]],
  signup_open: [[20, 0.25], [30, 0.6], [30, 1], [20, 1], [10, 0.1]],
};
const ADMIN_RATE = 2; // iterações/s (constante)
const ADMIN_DURATION = 60;

function definitions() {
  return {
    // --- MODELO FECHADO: navegação no catálogo (rotas públicas) ---
    browse_closed: {
      seconds: total(SHAPES.browse_closed),
      config: {
        executor: 'ramping-vus',
        exec: 'browseClosed',
        startVUs: 0,
        stages: closedStages(ENV.PEAK_VUS, SHAPES.browse_closed),
        gracefulRampDown: '10s',
        gracefulStop: '10s',
        tags: { model: 'closed', flow: 'browse' },
      },
    },

    // --- MODELO FECHADO: jornada de compra de clientes (massa de dados em arquivo) ---
    customer_closed: {
      seconds: total(SHAPES.customer_closed),
      config: {
        executor: 'ramping-vus',
        exec: 'customerClosed',
        startVUs: 0,
        stages: closedStages(Math.min(USERS_IN_FILE, Math.round(ENV.PEAK_VUS / 2)), SHAPES.customer_closed),
        gracefulRampDown: '10s',
        gracefulStop: '10s',
        tags: { model: 'closed', flow: 'customer_journey' },
      },
    },

    // --- MODELO ABERTO: novos clientes (cadastro único + compra) por segundo ---
    signup_open: {
      seconds: total(SHAPES.signup_open),
      config: {
        executor: 'ramping-arrival-rate',
        exec: 'signupOpen',
        startRate: 1,
        timeUnit: '1s', // as metas (target) abaixo são iterações por segundo
        preAllocatedVUs: 30,
        maxVUs: 200,
        stages: openStages(ENV.PEAK_RATE, SHAPES.signup_open),
        gracefulStop: '10s',
        tags: { model: 'open', flow: 'signup_and_buy' },
      },
    },

    // --- MODELO ABERTO: taxa constante de cadastro de produtos pelo admin ---
    admin_open: {
      seconds: ADMIN_DURATION,
      config: {
        executor: 'constant-arrival-rate',
        exec: 'adminOpen',
        rate: ADMIN_RATE,
        timeUnit: '1s',
        duration: sec(ADMIN_DURATION),
        preAllocatedVUs: 10,
        maxVUs: 50,
        gracefulStop: '10s',
        tags: { model: 'open', flow: 'admin_catalog' },
      },
    },
  };
}

export function buildScenarios() {
  // Smoke: 1 iteração de cada fluxo, só para validar que o script funciona
  if (ENV.TEST_TYPE === 'smoke') {
    const smoke = {};
    for (const [name, def] of Object.entries(definitions())) {
      smoke[name] = {
        executor: 'per-vu-iterations',
        exec: def.config.exec,
        vus: 1,
        iterations: 1,
        maxDuration: '2m',
        tags: def.config.tags,
      };
    }
    return smoke;
  }

  const defs = definitions();
  const selected = ENV.SCENARIOS.length ? ENV.SCENARIOS : Object.keys(defs);
  const scenarios = {};
  let offset = 0;

  for (const name of selected) {
    const def = defs[name];
    if (!def) {
      throw new Error(`Cenário desconhecido: "${name}". Opções: ${Object.keys(defs).join(', ')}`);
    }
    scenarios[name] = { ...def.config };
    if (ENV.RUN_MODE === 'sequential') {
      scenarios[name].startTime = sec(offset);
      offset += def.seconds + GAP_SECONDS;
    }
  }
  return scenarios;
}
