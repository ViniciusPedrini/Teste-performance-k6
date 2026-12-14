import http from 'k6/http';
import { check } from 'k6';
import { ENV } from '../config/env.js';
import { appErrors, clientErrors } from './metrics.js';

const toQueryString = (query = {}) => {
  const parts = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  return parts.length ? `?${parts.join('&')}` : '';
};

/**
 * Wrapper único para todas as chamadas HTTP do teste.
 *  - tag `endpoint`: permite métricas/thresholds por endpoint
 *  - `expected`: status considerados sucesso (alimenta http_req_failed)
 *  - `token`: JWT obtido em outra request (reaproveitamento) -> header Authorization
 *  - classifica o resultado: 5xx/timeout => app_errors; 4xx => client_errors
 */
export function api(method, path, { endpoint, body, token, query, expected = [200] } = {}) {
  const params = {
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    tags: { endpoint },
    responseCallback: http.expectedStatuses(...expected),
    timeout: '30s',
  };
  if (token) params.headers.Authorization = `Bearer ${token}`;

  const url = `${ENV.BASE_URL}${path}${toQueryString(query)}`;
  const res = http.request(method, url, body ? JSON.stringify(body) : null, params);

  // status 0 = falha de rede/timeout; >= 500 = erro da aplicação
  appErrors.add(res.status === 0 || res.status >= 500, { endpoint });
  if (res.status >= 400 && res.status < 500) clientErrors.add(1, { endpoint });

  return res;
}

/** check() que já carrega a tag do endpoint (para filtrar no dashboard/resumo) */
export function verify(res, endpoint, checks) {
  return check(res, checks, { endpoint });
}

/** Faz o parse do JSON sem estourar exceção se o corpo não for JSON válido */
export function jsonBody(res) {
  try {
    return res.json();
  } catch (e) {
    return null;
  }
}

export const hasStatus = (code) => (r) => r.status === code;
export const isJson = (r) => (r.headers['Content-Type'] || '').includes('application/json');
