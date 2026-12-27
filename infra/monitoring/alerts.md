# Observabilidad, SLOs y Alertas — Mili (Mi Libretica)

Como PWA 100% *local-first* sin servidor de telemetría (cumpliendo `NFR-10`: cero PII saliente), la observabilidad se divide en **monitoreo externo sintético del hosting estático** y **diagnóstico local exportable manualmente**.

## 1. Four Golden Signals (Adaptadas)

| Señal | Qué medir | Herramienta / Fuente |
|---|---|---|
| **Latencia** | TTFB/LCP de primera carga y `p95` de operaciones IndexedDB | Cloudflare Web Analytics (sin cookies) / `tests/performance/benchmark.test.ts` |
| **Tráfico** | Peticiones de activos estáticos y descargas de primera visita | Panel de Cloudflare Pages (agregado, sin PII) |
| **Errores** | Respuestas HTTP `4xx`/`5xx` en `/`, `/sw.js`, `/health.json`; fallos de `DolarApiClient` en logs locales | Monitoreo sintético + buffer local `mili-diagnostico.json` |
| **Saturación** | Tamaño del bundle (`<= 250 KB` gzip) y cuota de almacenamiento del dispositivo (`>= 80%` dispara aviso en app) | `npm run audit:bundle` en CI + `estimateStorageUsage()` en cliente |

## 2. SLOs y Alertas Accionables

| Alerta | Condición | Severidad | Runbook asociado |
|---|---|---|---|
| **Caída de disponibilidad estática** | `GET /health.json` != `200` o no contiene `"status":"ok"` durante 5 min consecutivos | Crítica | [Runbook 2: Disponibilidad / Rollback](../../docs/06_operaciones/runbooks.md) |
| **Regresión de cabeceras de seguridad** | Ausencia de `Content-Security-Policy` o `Strict-Transport-Security` en `/` tras deploy | Alta | [Runbook 2: Disponibilidad / Rollback](../../docs/06_operaciones/runbooks.md) |
| **Degradación de API externa BCV** | Fallos consecutivos `bcv_fetch_http_error` / `bcv_fetch_timeout` reportados por usuarias | Media | [Runbook 3: Indisponibilidad de DolarApi](../../docs/06_operaciones/runbooks.md) |
| **Exceso de presupuesto de bundle** | `npm run audit:bundle` > `250 KB` gzip en PR | Media (bloquea CI) | [Runbook 4: Optimización y Release](../../docs/06_operaciones/runbooks.md) |
