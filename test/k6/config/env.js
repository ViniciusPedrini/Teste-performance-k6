// ---------------------------------------------------------------------------
// VARIÁVEIS DE AMBIENTE
// Tudo que pode mudar entre execuções é lido de __ENV (k6 run -e CHAVE=valor)
// e possui um valor padrão, para que o teste rode sem nenhuma configuração.
// ---------------------------------------------------------------------------

const num = (value, fallback) =>
  value !== undefined && value !== '' && !isNaN(Number(value)) ? Number(value) : fallback;

export const ENV = {
  // URL base da API alvo
  BASE_URL: (__ENV.BASE_URL || 'http://localhost:3000').replace(/\/+$/, ''),

  // Credenciais do usuário administrador (usado no setup)
  ADMIN_EMAIL: __ENV.ADMIN_EMAIL || 'admin@ecommerce.local',
  ADMIN_PASSWORD: __ENV.ADMIN_PASSWORD || '123456',

  // smoke = 1 iteração de cada fluxo (validação rápida) | load = carga completa
  TEST_TYPE: __ENV.TEST_TYPE || 'load',

  // sequential = cenários um após o outro (isola a evidência por fase)
  // parallel   = todos os cenários ao mesmo tempo
  RUN_MODE: __ENV.RUN_MODE || 'sequential',

  // Lista (separada por vírgula) para rodar só alguns cenários
  // ex.: SCENARIOS=browse_closed,signup_open
  SCENARIOS: (__ENV.SCENARIOS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  // Think time (segundos) entre uma ação e outra do "usuário"
  THINK_TIME_MIN: num(__ENV.THINK_TIME_MIN, 0.5),
  THINK_TIME_MAX: num(__ENV.THINK_TIME_MAX, 1.5),

  // Pico do modelo FECHADO (usuários virtuais simultâneos)
  PEAK_VUS: num(__ENV.PEAK_VUS, 120),
  // Pico do modelo ABERTO (iterações iniciadas por segundo)
  PEAK_RATE: num(__ENV.PEAK_RATE, 15),

  // SLO da API (valores esperados para TODOS os endpoints)
  SLO_AVG_MS: num(__ENV.SLO_AVG_MS, 400), // latência média <= 400ms
  SLO_ERROR_RATE: num(__ENV.SLO_ERROR_RATE, 0.01), // erros da aplicação <= 1%
};
