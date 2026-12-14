import { ENDPOINTS } from '../config/endpoints.js';
import { ENV } from '../config/env.js';

const vals = (metric) => (metric ? metric.values || metric : null);
const fmt = (n, d = 1) => (typeof n === 'number' && isFinite(n) ? n.toFixed(d) : '-');
const pct = (n) => (typeof n === 'number' ? `${(n * 100).toFixed(2)}%` : '-');

/** Monta as linhas (uma por endpoint) a partir do objeto `data` do handleSummary */
export function endpointRows(data) {
  const rows = [];
  for (const [key, label] of Object.entries(ENDPOINTS)) {
    const dur = vals(data.metrics[`http_req_duration{endpoint:${key}}`]);
    const err = vals(data.metrics[`app_errors{endpoint:${key}}`]);
    if (!dur || !dur.count) continue;
    const avg = dur.avg;
    const p95 = dur['p(95)'];
    const errRate = err ? err.rate : 0;
    const violatesLatency = avg > ENV.SLO_AVG_MS;
    const violatesErrors = errRate > ENV.SLO_ERROR_RATE;
    rows.push({
      key,
      label,
      requests: dur.count,
      avg,
      p95,
      max: dur.max,
      errRate,
      violatesLatency,
      violatesErrors,
      ok: !violatesLatency && !violatesErrors,
    });
  }
  return rows;
}

export function markdownReport(data) {
  const rows = endpointRows(data);
  const lines = [
    `# Resumo por endpoint`,
    ``,
    `SLO: latência média <= ${ENV.SLO_AVG_MS} ms e erros da aplicação (5xx/timeout) <= ${pct(ENV.SLO_ERROR_RATE)}.`,
    ``,
    `| Endpoint | Requests | Média (ms) | p95 (ms) | Máx (ms) | Erros app | Status SLO |`,
    `|---|---:|---:|---:|---:|---:|---|`,
  ];
  for (const r of rows) {
    const flags = [r.violatesLatency ? 'LATÊNCIA' : '', r.violatesErrors ? 'ERROS' : ''].filter(Boolean).join(' + ');
    lines.push(
      `| ${r.label} | ${r.requests} | ${fmt(r.avg)} | ${fmt(r.p95)} | ${fmt(r.max)} | ${pct(r.errRate)} | ${
        r.ok ? 'OK' : `VIOLA (${flags})`
      } |`,
    );
  }
  return lines.join('\n') + '\n';
}

export function consoleReport(data) {
  const rows = endpointRows(data);
  const pad = (s, n) => String(s).padEnd(n);
  const padL = (s, n) => String(s).padStart(n);
  const out = [];
  out.push('');
  out.push(`=== RESUMO POR ENDPOINT (SLO: média <= ${ENV.SLO_AVG_MS}ms | erros app <= ${pct(ENV.SLO_ERROR_RATE)}) ===`);
  out.push(`${pad('endpoint', 26)}${padL('reqs', 8)}${padL('avg(ms)', 10)}${padL('p95(ms)', 10)}${padL('erros', 10)}  SLO`);
  for (const r of rows) {
    const flags = [r.violatesLatency ? 'LATENCIA' : '', r.violatesErrors ? 'ERROS' : ''].filter(Boolean).join('+');
    out.push(
      `${pad(r.label, 26)}${padL(r.requests, 8)}${padL(fmt(r.avg), 10)}${padL(fmt(r.p95), 10)}${padL(pct(r.errRate), 10)}  ${
        r.ok ? 'ok' : `VIOLA (${flags})`
      }`,
    );
  }

  // Métricas globais / customizadas
  const g = (name, field) => {
    const v = vals(data.metrics[name]);
    return v ? v[field] : undefined;
  };
  out.push('');
  out.push('=== MÉTRICAS GLOBAIS ===');
  out.push(`requests totais ........ ${g('http_reqs', 'count')}  (${fmt(g('http_reqs', 'rate'))} req/s)`);
  out.push(`duração média .......... ${fmt(g('http_req_duration', 'avg'))} ms | p95 ${fmt(g('http_req_duration', 'p(95)'))} ms`);
  out.push(`erros da aplicação ..... ${pct(g('app_errors', 'rate'))}`);
  out.push(`http_req_failed ........ ${pct(g('http_req_failed', 'rate'))}`);
  out.push(`checks ................. ${pct(g('checks', 'rate'))}`);
  out.push(`pedidos criados ........ ${g('orders_created', 'count') || 0} | sucesso ${pct(g('order_success_rate', 'rate'))}`);
  out.push(`usuários cadastrados ... ${g('users_registered', 'count') || 0}`);
  out.push(`produtos criados ....... ${g('products_created', 'count') || 0}`);

  // Thresholds
  out.push('');
  out.push('=== THRESHOLDS ===');
  let failed = 0;
  let passed = 0;
  for (const [name, metric] of Object.entries(data.metrics)) {
    if (!metric.thresholds) continue;
    for (const [expr, res] of Object.entries(metric.thresholds)) {
      const ok = typeof res === 'object' ? res.ok : !res;
      if (ok) passed++;
      else {
        failed++;
        out.push(`FAIL  ${name}  ${expr}`);
      }
    }
  }
  out.push(`\n${passed} threshold(s) passaram, ${failed} violado(s).`);
  out.push('');
  return out.join('\n');
}
