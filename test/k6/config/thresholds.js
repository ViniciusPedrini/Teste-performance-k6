import { ENV } from './env.js';
import { ENDPOINTS } from './endpoints.js';

// ---------------------------------------------------------------------------
// THRESHOLDS (critérios de aceitação automáticos)
//  - Globais: valem para a execução toda.
//  - Por endpoint: usam sub-métricas via tag (`metrica{endpoint:nome}`), o que
//    permite apontar QUAL endpoint violou o SLO.
// SLO: latência média <= 400ms e taxa de erros da aplicação <= 1%.
// ---------------------------------------------------------------------------
export function buildThresholds() {
  const slaLatency = `avg<${ENV.SLO_AVG_MS}`;
  const slaErrors = `rate<${ENV.SLO_ERROR_RATE}`;

  const thresholds = {
    // --- globais ---
    http_req_duration: [slaLatency],
    http_req_failed: [slaErrors],
    app_errors: [slaErrors], // 5xx / timeout (erro da aplicação)
    checks: ['rate>0.95'],

    // --- métricas customizadas de negócio ---
    order_success_rate: ['rate>0.99'],
    checkout_flow_duration: ['p(95)<8000'],
    browse_flow_duration: ['p(95)<10000'],
    orders_created: ['count>0'],
    users_registered: ['count>0'],
  };

  // --- por endpoint ---
  for (const name of Object.keys(ENDPOINTS)) {
    thresholds[`http_req_duration{endpoint:${name}}`] = [slaLatency];
    thresholds[`app_errors{endpoint:${name}}`] = [slaErrors];
  }

  return thresholds;
}
