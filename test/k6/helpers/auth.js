import { api, hasStatus, isJson, jsonBody, verify } from './http.js';
import { usersRegistered } from './metrics.js';

/** POST /auth/register com dados únicos gerados dinamicamente */
export function register(user) {
  const res = api('POST', '/auth/register', {
    endpoint: 'register',
    body: user,
    expected: [201],
  });

  const ok = verify(res, 'register', {
    'register: status 201': hasStatus(201),
    'register: retorna usuário com o e-mail enviado': (r) => {
      const body = jsonBody(r);
      return !!body && !!body.user && body.user.email === user.email;
    },
  });
  if (ok) usersRegistered.add(1);
  return res;
}

/**
 * POST /auth/login -> devolve o JWT.
 * O token retornado aqui é REAPROVEITADO nas requests seguintes
 * (cart, orders, users/me...) pelo header Authorization.
 */
export function login(email, password) {
  const res = api('POST', '/auth/login', {
    endpoint: 'login',
    body: { email, password },
    expected: [200],
  });

  verify(res, 'login', {
    'login: status 200': hasStatus(200),
    'login: resposta é JSON': isJson,
    'login: retorna token JWT': (r) => {
      const body = jsonBody(r);
      return !!body && typeof body.token === 'string' && body.token.split('.').length === 3;
    },
  });

  const body = jsonBody(res);
  return body && body.token ? body.token : null;
}

/** GET /users/me autenticado */
export function getProfile(token, expectedEmail) {
  const res = api('GET', '/users/me', { endpoint: 'me', token });
  verify(res, 'me', {
    'me: status 200': hasStatus(200),
    'me: e-mail confere com o usuário logado': (r) => {
      const body = jsonBody(r);
      return !!body && (!expectedEmail || body.email === expectedEmail);
    },
  });
  return res;
}
