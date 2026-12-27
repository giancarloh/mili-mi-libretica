# Reporte de QA y Auditoría de Seguridad — Mili (Mi Libretica)

> **Versión evaluada:** `0.1.0` (rama `feat/mili-mvp`)  
> **Fecha:** 2026-12-27  
> **Referencias:** [functional_requirements.md](../02_requisitos/functional_requirements.md) · [non_functional_requirements.md](../02_requisitos/non_functional_requirements.md) · [threat_model_stride.md](../03_arquitectura/threat_model_stride.md)

---

## 1. Resumen de Ejecuciones Automatizadas

| Verificación | Comando | Resultado exacto |
|---|---|---|
| **Tipado estricto (TS)** | `npm run typecheck` | PASS (`0` errores) |
| **Linting y seguridad estática** | `npm run lint` | PASS (`0` errores, `0` warnings; `no-eval`, `no-empty` activos) |
| **Unitarias, Integración y Performance** | `npm test` | PASS — `15` archivos / `47` pruebas en `9,91 s` (`benchmark.test.ts` `5.000` movs + restore en `1.330 ms`) |
| **Build de producción PWA** | `npm run build` | PASS — `dist/` generado en `2,35 s`, `precache 14 entries (463.29 KiB)` |
| **Presupuesto de bundle (`NFR-01`)** | `npm run audit:bundle` | PASS — **`134,8 KB gzip`** (`JS 131,2 KB` + `CSS 3,1 KB` + `HTML 0,5 KB`) vs. límite `250 KB` |
| **E2E móvil + offline + seguridad** | `npm run test:e2e` | PASS — `1/1` suite en `mobile-chromium` (`Pixel 7` + `320×568`), `6,2 s`, `0` errores de consola |
| **Auditoría SCA (producción)** | `npm audit --omit=dev` | PASS — `found 0 vulnerabilities` |
| **Formato de código** | `npm run format:check` | PASS — Prettier limpio en `src/`, `tests/` y `scripts/` |
| **Revisión XSS / inline styles CSP** | `rg` sobre `src/` | PASS — `0` usos de `dangerouslySetInnerHTML`, `innerHTML` ni `style={` |
| **Revisión independiente de rama** | Subagente `research` | PASS tras 1 ciclo de corrección — **3 Críticos + 12 Importantes** corregidos y verificados con pruebas `RED → GREEN` |
| **Validación YAML CI/CD** | `YAML.safe_load_file` | PASS — `ci.yml`, `cd.yml`, `dependabot.yml` válidos |

*(Nota sobre dependencias de desarrollo: `npm audit` total reportó advertencias transitorias de herramientas de build/dev, mientras que dependencias de producción reportan **0 vulnerabilidades**, cumpliendo `NFR-15`. Se gestionarán actualizaciones mediante `.github/dependabot.yml`.)*

---

## 2. Trazabilidad UAT — Requisitos Funcionales (Gherkin)

| Historia | Descripción | Prioridad | Evidencia automatizada | Estado |
|---|---|---|---|---|
| `US-01` | Tasas `BCV`/`PERSONALIZADA` manuales offline + validación | Must | `money.test.ts`, `movimientos.test.ts`, `anotar-flow.test.tsx` | Verificado |
| `US-02` | Botón *"Actualizar tasa"* DolarApi + alerta `> 20%` + errores | Must | `dolarApiClient.test.ts`, `movimientos.test.ts`, `pendientes-libreta.test.tsx`, `mili.spec.ts` | Verificado |
| `US-03` | Cambio de `moneda_referencia` e historial de tasas | Must/Should | `movimientos.test.ts`, `LibretaScreen.tsx` | Verificado |
| `US-04` | Registro rápido gasto/ingreso multimoneda con tasa congelada | Must | `money.test.ts`, `movimientos.test.ts`, `anotar-flow.test.tsx`, `mili.spec.ts` | Verificado |
| `US-05` | Edición/eliminación y reversión atómica vinculada (`RD-07`) | Must | `movimientos.test.ts` (incl. Review Focus #5) | Verificado |
| `US-06` | Búsqueda/filtros y gestión/archivado de categorías | Should | `movimientos.test.ts`, `MovimientosScreen.tsx` | Verificado |
| `US-07` | Ciclo configurable (`QUINCENAL`, `MENSUAL_CALENDARIO`, `MENSUAL_CORTE`) | Must | `cycles.test.ts` (incl. bisiesto `2024-02-29` y `dia_corte=28`) | Verificado |
| `US-08` | Presupuesto global y topes con estado textual + color | Must | `compromisos.test.ts` (`CERCA_LIMITE`) | Verificado |
| `US-09` | Resumen separado real vs. pendiente (`RD-03`) + métodos de pago | Must/Should | `compromisos.test.ts`, `anotar-flow.test.tsx` | Verificado |
| `US-10` | Gastos fijos idempotentes `POR_CONFIRMAR` / confirmar / omitir | Must | `compromisos.test.ts` (incl. concurrencia Review Focus #4) | Verificado |
| `US-11` | Compras en cuotas tipo Cashea + residuo en última cuota (`RD-04`) | Must | `installments.test.ts`, `pendientes-libreta.test.tsx` | Verificado |
| `US-12` | Pago de cuota pendiente en `Bs.`/`USD` y guarda doble pago | Must | `compromisos.test.ts`, `movimientos.test.ts` | Verificado |
| `US-13` | Deudas bilaterales con abonos parciales y tolerancia `0,01` (`RD-06`) | Must | `compromisos.test.ts`, `movimientos.test.ts` | Verificado |
| `US-14` | Banner alertas de vencidos y próximos | Must | `compromisos.test.ts` | Verificado |
| `US-15` | Descarga de recordatorio `.ics` RFC 5545 sin CRLF injection | Should | `csv-ics.test.ts` | Verificado |
| `US-16` | Modo discreto con enmascaramiento visual y `aria` `"Monto oculto"` | Must | `ui-primitives.test.tsx`, `anotar-flow.test.tsx`, `mili.spec.ts` | Verificado |
| `US-17` | Export/import `RespaldoJSON` versionado (*Reemplazar* / *Fusionar*) | Must | `validation.test.ts`, `respaldos.test.ts`, `pendientes-libreta.test.tsx` | Verificado |
| `US-18` | Exportación CSV segura (`RD-10`) + recordatorio cada `7` días | Should | `csv-ics.test.ts`, `respaldos.test.ts` | Verificado |
| `US-19` | PWA instalable y 100% offline con aviso controlado de actualización | Must | `vite build` (`dist/sw.js`), `mili.spec.ts` (`setOffline(true)`) | Verificado |

---

## 3. Verificación de NFRs Clave y Seguridad STRIDE

- **`NFR-01` (Peso bundle):** `132,9 KB gzip` <= `250 KB` ✅
- **`NFR-04`, `NFR-17`, `NFR-20` (Rendimiento local):** `5.000` registros + consultas `p95` + escritura + respaldo/restauración completados en `1.000 ms` totales dentro de `fake-indexeddb` ✅
- **`NFR-06` (Offline):** recarga real en Chromium con `context.setOffline(true)` verificada ✅
- **`NFR-09`, `NFR-10` (API externa y `0` PII):** timeout `6 s` probado, `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, inspección de red E2E sin peticiones externas no autorizadas ✅
- **`NFR-11`, `NFR-12`, `NFR-13`, `NFR-14` (Seguridad):** `_headers` + `nginx.conf` con `CSP` estricta sin `unsafe-inline` ni `unsafe-eval`, XSS `<script>` bloqueado en E2E, neutralización CSV de `= + - @ \t \r`, rechazo de `__proto__`, `constructor`, claves extra, referencias rotas y `schema_version: 2.0.0` ✅
- **`NFR-15` (SCA):** `0` vulnerabilidades en dependencias de producción ✅
- **`NFR-16`, `NFR-22`, `NFR-23` (Accesibilidad y móvil):** `<dialog>` nativo, `<progress>` nativo, objetivos táctiles `>= 44×44 px`, contraste `>= 4,5:1`, `0` overflow horizontal en `320×568` ✅

---

## 4. Limitaciones y Pruebas Manuales Pendientes Post-Despliegue

1. **Verificación física en Safari iOS:** probar instalación en pantalla de inicio, *light-dismiss* fallback del `<dialog>` y persistencia offline en un iPhone real (`NFR-24`).
2. **Smoke check CORS en vivo contra `ve.dolarapi.com`:** ejecutar desde la URL HTTPS real de Cloudflare Pages (`Runbook 3`).
3. **Core Web Vitals en producción (Lighthouse):** confirmar `LCP <= 2,5 s` en `Slow 4G` y `<= 1,0 s` offline una vez publicado en Cloudflare Pages.
