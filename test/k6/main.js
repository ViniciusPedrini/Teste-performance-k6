import { ENV } from './config/env.js';
import { buildScenarios } from './config/scenarios.js';
import { buildThresholds } from './config/thresholds.js';
import { api, hasStatus, jsonBody, verify } from './helpers/http.js';
import { newRunId } from './helpers/data.js';
import { login } from './helpers/auth.js';
import { consoleReport, markdownReport } from './helpers/report.js';
import { browseFlow } from './flows/browse.js';
import { customerFlow } from './flows/customer.js';
import { signupFlow } from './flows/signup.js';
import { adminFlow } from './flows/admin.js';
import { fail } from 'k6';

// Ponto de entrada. Cenários, thresholds e fluxos ficam em módulos separados
// (config/, flows/, helpers/) -> modularização do teste.
export const options = {
  scenarios: buildScenarios(),
  thresholds: buildThresholds(),
  summaryTrendStats: ['count', 'avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

// ---------------------------------------------------------------------------
// SETUP: roda UMA única vez antes dos cenários. O que for retornado aqui é
// entregue (somente leitura) a todas as funções de cenário e ao teardown.
// ---------------------------------------------------------------------------
export function setup() {
  // 1) Garante que a API está no ar; senão aborta antes de gerar carga inútil
  const status = api('GET', '/status', { endpoint: 'status' });
  if (!verify(status, 'status', { 'status: API disponível (200)': hasStatus(200) })) {
    fail(`API indisponível em ${ENV.BASE_URL} (status ${status.status}). Suba a API antes de rodar o teste.`);
  }

  // 2) Autentica o admin uma vez; o token será reaproveitado por todos os VUs do fluxo admin
  const adminToken = login(ENV.ADMIN_EMAIL, ENV.ADMIN_PASSWORD);
  if (!adminToken) fail('Não foi possível autenticar o admin no setup().');

  // 3) Busca as categorias existentes para cadastrar produtos em categorias válidas
  const categories = api('GET', '/categories', { endpoint: 'categories' });
  const categoryIds = (jsonBody(categories).items || []).map((c) => c.id);
  if (!categoryIds.length) fail('Nenhuma categoria encontrada no setup().');

  const data = { runId: newRunId(), adminToken, categoryIds };
  console.log(`[setup] runId=${data.runId} baseUrl=${ENV.BASE_URL} tipo=${ENV.TEST_TYPE} modo=${ENV.RUN_MODE}`);
  return data;
}

// Funções referenciadas por `exec` em config/scenarios.js
export function browseClosed() {
  browseFlow();
}
export function customerClosed() {
  customerFlow();
}
export function signupOpen(data) {
  signupFlow(data);
}
export function adminOpen(data) {
  adminFlow(data);
}

export function teardown(data) {
  console.log(`[teardown] execução ${data.runId} finalizada.`);
}

// Gera o resumo no terminal + arquivos em reports/ (JSON e Markdown por endpoint)
export function handleSummary(data) {
  return {
    stdout: consoleReport(data),
    'reports/summary.json': JSON.stringify(data, null, 2),
    'reports/endpoint-summary.md': markdownReport(data),
  };
}
