# Resumo por endpoint

SLO: latência média <= 400 ms e erros da aplicação (5xx/timeout) <= 1.00%.

| Endpoint | Requests | Média (ms) | p95 (ms) | Máx (ms) | Erros app | Status SLO |
|---|---:|---:|---:|---:|---:|---|
| GET /status | 1 | 4.0 | 4.0 | 4.0 | 0.00% | OK |
| POST /auth/register | 968 | 26.8 | 51.1 | 101.3 | 0.00% | OK |
| POST /auth/login | 1613 | 16.5 | 40.6 | 74.5 | 0.00% | OK |
| GET /users/me | 1612 | 6.0 | 21.7 | 69.9 | 0.00% | OK |
| GET /categories | 1678 | 1.0 | 1.8 | 8.0 | 0.00% | OK |
| GET /products | 1677 | 778.7 | 2502.2 | 2508.3 | 0.00% | VIOLA (LATÊNCIA) |
| GET /products/:id | 2442 | 1.2 | 2.4 | 8.0 | 0.00% | OK |
| GET /products/:id/stock | 1677 | 1.2 | 2.2 | 9.8 | 0.00% | OK |
| GET /search/products | 1677 | 1192.8 | 2003.1 | 2014.7 | 0.00% | VIOLA (LATÊNCIA) |
| POST /products | 121 | 2.0 | 3.1 | 3.7 | 0.00% | OK |
| PATCH /products/:id | 121 | 2.3 | 3.9 | 5.2 | 0.00% | OK |
| DELETE /cart | 644 | 0.7 | 1.2 | 4.2 | 0.00% | OK |
| POST /cart/items | 1612 | 4.0 | 18.3 | 48.7 | 0.00% | OK |
| GET /cart | 644 | 0.7 | 1.3 | 3.8 | 0.00% | OK |
| POST /orders | 1612 | 57.3 | 77.3 | 106.4 | 87.66% | VIOLA (ERROS) |
| GET /orders | 644 | 52.2 | 53.9 | 58.7 | 24.38% | VIOLA (ERROS) |
| GET /orders/:id | 197 | 3.7 | 19.4 | 36.3 | 0.00% | OK |
