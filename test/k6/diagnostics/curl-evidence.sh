#!/usr/bin/env bash
# Evidência manual (sem k6): mostra com curl o comportamento dos endpoints suspeitos
# em "repouso" (1 request isolada) e "sob carga" (enquanto outras requests inundam a API).
# A API degrada conforme o nº de requests/s dos últimos 1 s (src/utils/performance.js).
#
# Uso:  ./diagnostics/curl-evidence.sh [BASE_URL]
BASE="${1:-http://localhost:3000}"
FMT='%{http_code}  tempo_total=%{time_total}s'

echo "### Login e carrinho (preparação)"
TOKEN=$(curl -s -X POST "$BASE/auth/login" -H 'Content-Type: application/json' \
  -d '{"email":"admin@ecommerce.local","password":"123456"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

probe() { # $1=rotulo  demais=args do curl
  local label="$1"; shift
  printf '%-44s ' "$label"
  curl -s -o /dev/null -w "$FMT\n" "$@"
}

echo; echo "### 1) EM REPOUSO (1 request isolada)"
sleep 2
probe "GET /products"            "$BASE/products?limit=10"
probe "GET /search/products"     "$BASE/search/products?q=Notebook&limit=10"
probe "GET /orders"              "$BASE/orders" -H "Authorization: Bearer $TOKEN"
curl -s -o /dev/null -X POST "$BASE/cart/items" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"productId":155,"quantity":1}'
probe "POST /orders"             -X POST "$BASE/orders" -H "Authorization: Bearer $TOKEN"

echo; echo "### 2) SOB CARGA (~150+ req/s de fundo em GET /status)"
sleep 2
( seq 1 6000 | xargs -P 100 -I{} curl -s -o /dev/null "$BASE/status" ) &
FLOOD=$!
sleep 1
for i in 1 2 3; do
  probe "GET /products (#$i)"        "$BASE/products?limit=10"
  probe "GET /search/products (#$i)" "$BASE/search/products?q=Notebook&limit=10"
  probe "GET /orders (#$i)"          "$BASE/orders" -H "Authorization: Bearer $TOKEN"
  curl -s -o /dev/null -X POST "$BASE/cart/items" -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"productId":155,"quantity":1}'
  printf '%-44s ' "POST /orders (#$i)"
  curl -s -X POST "$BASE/orders" -H "Authorization: Bearer $TOKEN" -w "  -> %{http_code} tempo_total=%{time_total}s\n"
done
kill $FLOOD 2>/dev/null; wait 2>/dev/null
