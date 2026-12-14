import exec from 'k6/execution';
import crypto from 'k6/crypto';
import { sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { ENV } from '../config/env.js';

// ---------------------------------------------------------------------------
// MASSA DE DADOS EXTERNA (Data Driven Test)
// SharedArray lê os arquivos JSON UMA vez e compartilha a memória entre todos
// os VUs (em vez de copiar o arquivo para cada VU). Só pode ser criado no
// contexto de init (nível de módulo).
// ---------------------------------------------------------------------------
export const users = new SharedArray('users', () => JSON.parse(open('../data/users.json')));
export const products = new SharedArray('products', () => JSON.parse(open('../data/products.json')));
export const catalogQueries = new SharedArray('catalogQueries', () =>
  JSON.parse(open('../data/catalog-queries.json')),
);

/** Linha aleatória de um SharedArray */
export const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

/**
 * Cada VU usa SEMPRE o mesmo usuário do arquivo (VU 1 -> linha 0, VU 2 -> linha 1 ...).
 * Assim dois VUs simultâneos não disputam o mesmo carrinho.
 */
export const userForCurrentVu = () => users[(exec.vu.idInTest - 1) % users.length];

// ---------------------------------------------------------------------------
// GERAÇÃO DINÂMICA DE DADOS ÚNICOS
// A API rejeita e-mail repetido (409). Por isso o e-mail/nome são montados com:
//   runId (único por execução) + id do VU + nº da iteração + sufixo aleatório.
// ---------------------------------------------------------------------------
const randomHex = (bytes = 4) =>
  Array.from(new Uint8Array(crypto.randomBytes(bytes)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

export const newRunId = () => `${Date.now().toString(36)}${randomHex(2)}`;

export function uniqueSuffix(runId) {
  return `${runId}-${exec.vu.idInTest}-${exec.vu.iterationInScenario}-${randomHex(3)}`;
}

export function uniqueUser(runId) {
  const suffix = uniqueSuffix(runId);
  return {
    name: `Cliente K6 ${suffix}`,
    email: `k6.${suffix}@loadtest.local`.toLowerCase(),
    password: `Senha-${randomHex(4)}`, // >= 6 caracteres, exigência da API
  };
}

export function uniqueProduct(runId, categoryId) {
  const suffix = uniqueSuffix(runId);
  return {
    name: `Produto K6 ${suffix}`,
    description: `Produto criado pelo teste de carga (${suffix})`,
    categoryId,
    price: Number((10 + Math.random() * 990).toFixed(2)),
    stock: 50,
  };
}

// ---------------------------------------------------------------------------
// THINK TIME: pausa aleatória entre ações para simular o tempo de leitura/decisão
// de um usuário real. Configurável por THINK_TIME_MIN / THINK_TIME_MAX.
// ---------------------------------------------------------------------------
export function thinkTime(min = ENV.THINK_TIME_MIN, max = ENV.THINK_TIME_MAX) {
  sleep(min + Math.random() * (max - min));
}
