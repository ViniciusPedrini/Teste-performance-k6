# Sonda de endpoints: métricas por nível de carga

SLO: média <= 400 ms e erros da aplicação <= 1%. "Carga" = requests/s totais aplicados à API durante o degrau.

| Endpoint | Carga (req/s) | Requests medidas | Média (ms) | p95 (ms) | Máx (ms) | Erros 5xx | SLO |
|---|---:|---:|---:|---:|---:|---:|---|
| products_list | 5 | 61 | 53.2 | 54.2 | 54.3 | 0.0% | ok |
| products_list | 25 | 301 | 53.0 | 54.0 | 55.7 | 0.0% | ok |
| products_list | 50 | 600 | 194.1 | 203.0 | 206.7 | 0.0% | ok |
| products_list | 80 | 945 | 758.8 | 803.1 | 819.1 | 0.0% | VIOLA |
| products_list | 120 | 1216 | 1652.0 | 2502.5 | 2514.0 | 0.0% | VIOLA |
| search_products | 5 | 60 | 53.3 | 54.1 | 54.4 | 0.0% | ok |
| search_products | 25 | 301 | 52.9 | 53.8 | 54.5 | 0.0% | ok |
| search_products | 50 | 601 | 52.7 | 53.8 | 60.6 | 0.0% | ok |
| search_products | 80 | 857 | 1603.7 | 2003.2 | 2005.5 | 0.0% | VIOLA |
| search_products | 120 | 1253 | 1902.1 | 2002.9 | 2007.6 | 0.0% | VIOLA |
| orders_list | 5 | 61 | 53.2 | 54.1 | 54.9 | 0.0% | ok |
| orders_list | 25 | 301 | 53.1 | 54.0 | 54.7 | 0.0% | ok |
| orders_list | 50 | 601 | 52.7 | 53.6 | 64.5 | 13.8% | VIOLA |
| orders_list | 80 | 961 | 51.7 | 52.8 | 58.9 | 29.9% | VIOLA |
| orders_list | 120 | 1440 | 51.4 | 52.5 | 56.1 | 77.2% | VIOLA |
| orders_create | 5 | 37 | 52.2 | 53.1 | 53.3 | 0.0% | ok |
| orders_create | 25 | 156 | 52.8 | 53.7 | 57.5 | 84.6% | VIOLA |
| orders_create | 50 | 301 | 52.4 | 53.4 | 53.9 | 87.4% | VIOLA |
| orders_create | 80 | 481 | 51.2 | 52.3 | 53.2 | 89.6% | VIOLA |
| orders_create | 120 | 720 | 51.2 | 52.3 | 58.7 | 88.5% | VIOLA |
