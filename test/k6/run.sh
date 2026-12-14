#!/usr/bin/env bash
# Executa o teste k6 gerando o web dashboard (HTML) em reports/.
#
# Uso:
#   ./run.sh                      # carga completa (~8 min)
#   ./run.sh smoke                # validação rápida (1 iteração por fluxo)
#   BASE_URL=http://host:3000 ./run.sh
#   SCENARIOS=browse_closed PEAK_VUS=80 ./run.sh
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v k6 >/dev/null 2>&1; then
  echo "k6 não encontrado. Instale: https://grafana.com/docs/k6/latest/set-up/install-k6/" >&2
  exit 1
fi

[[ "${1:-}" == "smoke" ]] && export TEST_TYPE=smoke

mkdir -p reports
export K6_WEB_DASHBOARD=true
export K6_WEB_DASHBOARD_PORT="${K6_WEB_DASHBOARD_PORT:-5665}"
export K6_WEB_DASHBOARD_EXPORT="${K6_WEB_DASHBOARD_EXPORT:-reports/web-dashboard.html}"

echo "Dashboard ao vivo: http://localhost:${K6_WEB_DASHBOARD_PORT}"
echo "Relatório HTML:    ${K6_WEB_DASHBOARD_EXPORT}"
# O exit code 99 significa "threshold violado" (esperado: a API tem endpoints fora do SLO).
k6 run main.js "${@:2}" || { code=$?; [[ $code -eq 99 ]] && echo "Thresholds violados (código 99) - veja o resumo acima." || exit $code; }
