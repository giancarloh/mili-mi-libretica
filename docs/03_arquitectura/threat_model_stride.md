# Modelado de Amenazas (STRIDE) — Mili (Mi Libretica)

> **Estado:** Borrador para aprobación de Gate 3 (Fase 3: UX/UI y Arquitectura)  
> **Versión:** 0.3.0  
> **Fecha:** 2026-12-27  
> **Alcance:** PWA estática *local-first* en navegador móvil, almacenamiento IndexedDB, importación/exportación de archivos (`JSON`, `CSV`, `.ics`) y consulta `GET` opcional a `https://ve.dolarapi.com/v1/dolares/oficial`.

---

## 1. Activos y Fronteras de Confianza

- **Activos:** registros financieros del hogar (`movimientos`, `deudas`, `cuotas`, `presupuestos`), historial de tasas e integridad de `RespaldoJSON`.
- **Fronteras de confianza:**
  1. **Internet → Navegador (API externa):** respuesta JSON de `ve.dolarapi.com` (no confiable).
  2. **Sistema de archivos → Navegador:** archivo `RespaldoJSON` importado por la usuaria (no confiable).
  3. **Navegador → Archivos / Apps externas:** exportación `CSV` (Excel/Sheets) y `.ics` (calendario nativo).
  4. **Entorno físico del dispositivo:** pantalla visible frente a terceros / teléfono prestado en el hogar.

---

## 2. Evaluación STRIDE

| Categoría | Vector de amenaza concreto | Prob. / Impacto | Controles técnicos y mitigaciones | Verificación (Fase 5) |
|---|---|---|---|---|
| **S — Spoofing (Suplantación)** | **S-01:** Respuesta falsificada o compromiso DNS/MITM al consultar la API de tasa BCV devolviendo un valor manipulado. | Baja / Media | Exclusivamente `HTTPS` (`HSTS`), `connect-src` acotado, validación numérica estricta (`> 0`), previsualización obligatoria antes de aplicar y alerta de confirmación ante variación `> 20%` (`US-02`). | Pruebas de integración mockeando valores extremos y verificación de CSP en `infra/`. |
| **S — Spoofing** | **S-02:** Entrega de activos PWA alterados desde un origen comprometido. | Baja / Alta | Hosting estático con HTTPS/HSTS, Service Worker mismo origen (`'self'`), `npm audit` y escaneo de secretos/SAST en CI (`NFR-15`). | Pipeline CI (SAST/SCA) + verificación de cabeceras. |
| **T — Tampering (Manipulación)** | **T-01:** Importación de un `RespaldoJSON` corrupto, truncado o maliciosamente manipulado (ej. montos negativos, saldos inconsistentes, *Prototype Pollution* con `__proto__`). | Media / Alta | Parseo JSON seguro + validación de esquema estricto rechazando propiedades inesperadas (`additionalProperties: false`), tipos exactos, rangos y referencias cruzadas **antes** de iniciar la transacción Dexie (`NFR-14`). | Pruebas unitarias/integración con payloads malformados y claves `__proto__` / `constructor`. |
| **T — Tampering** | **T-02:** XSS almacenado mediante `nota`, `categoria` o `contraparte` importados desde un JSON o ingresados manualmente. | Baja / Alta | Renderizado exclusivo con escape automático de React (prohibido `dangerouslySetInnerHTML` e `innerHTML`), CSP restrictiva (`script-src 'self'`, sin `unsafe-eval`) (`NFR-12`). | Regla ESLint + SAST + test E2E con `<script>` y `<img onerror>`. |
| **T — Tampering** | **T-03:** *CSV Formula Injection* al abrir el CSV exportado en Excel o Google Sheets (`=HYPERLINK(...)`, `+cmd|...`). | Media / Media | Neutralización `RD-10` prefijando `'` en todo campo de texto iniciado con `=`, `+`, `-`, `@`, `\t` o `\r`, y escape RFC 4180 de comillas/saltos de línea (`NFR-13`). | Pruebas unitarias sobre serializador CSV. |
| **T — Tampering** | **T-04:** Inyección CRLF o campos malformados en el archivo `.ics` exportado (`\r\n` dentro de `SUMMARY` o `DESCRIPTION`). | Baja / Baja | Sanitizar saltos de línea, `;`, `,` y `\` conforme a RFC 5545 al construir eventos `.ics`. | Pruebas unitarias sobre generador `.ics`. |
| **R — Repudiation (Repudio)** | **R-01:** Pérdida de rastro sobre qué tasa se usó en un pago pasado o si una tasa provino del BCV o de edición manual. | Media / Media | `tasa_aplicada_escala4` inmutable por movimiento (`RD-01`), `origen` (`MANUAL` / `API_EXTERNA`) y tabla `historial_tasas` con fecha/hora ISO UTC. | Pruebas de integración verificando inmutabilidad histórica. |
| **I — Information Disclosure (Divulgación)** | **I-01:** Fuga de datos financieros o PII hacia terceros (analítica, cookies, logs remotos o query strings). | Baja / Crítica | Arquitectura 100% *local-first* sin telemetría remota, `credentials: 'omit'`, `Referrer-Policy: no-referrer`, logs locales JSON sin montos/notas sensibles (`NFR-10`). | Prueba E2E inspeccionando peticiones de red salientes (`0` PII). |
| **I — Information Disclosure** | **I-02:** Visualización accidental de montos en un teléfono prestado o en público. | Media / Media | **Modo discreto** de un toque que enmascara importes visualmente y en lectores de pantalla (`US-16`, `NFR-16`). *Riesgo residual aceptado en MVP: acceso físico sin PIN local (roadmap v1.x).* | Prueba E2E de DOM visible y `aria-label` con modo discreto activo. |
| **I — Information Disclosure** | **I-03:** Respaldo JSON guardado en carpeta compartida o enviado por mensajería sin cifrar. | Media / Media | Aviso claro al exportar indicando que el archivo JSON/CSV contiene datos personales del hogar y debe guardarse en un lugar privado. *(Cifrado opcional con contraseña fuera de MVP -> v1.x.)* | Revisión de copy en flujo de respaldo. |
| **D — Denial of Service (Denegación de Servicio)** | **D-01:** Archivo `RespaldoJSON` gigante (bomba de memoria) o respuesta lenta/colgada de DolarApi bloqueando la app. | Media / Media | Límite de tamaño en importación (ej. `<= 25 MB` antes de `JSON.parse`), límite de longitud de textos y cuotas (`<= 24`), `AbortController` con timeout de `6 s` en `fetch` (`NFR-09`). | Pruebas unitarias de rechazo por tamaño y mock de timeout en DolarApi. |
| **D — Denial of Service** | **D-02:** Agotamiento de cuota del navegador (por acumulación o bucle de generación de instancias de gastos fijos). | Baja / Alta | Generación idempotente con índice único `[gasto_fijo_id+ciclo_clave]` (`RD-05`), aviso preventivo al `>= 80%` de cuota (`NFR-18`) y prueba de carga local con `10.000` registros (`NFR-17`). | Benchmark `tests/performance/` y prueba de idempotencia. |
| **E — Elevation of Privilege (Elevación de Privilegios)** | **E-01:** No aplica escalamiento de roles de servidor (app monousuario sin auth). Riesgo equivalente: ejecución arbitraria en contexto del mismo origen por dependencia comprometida (*supply chain*). | Baja / Crítica | Mínimas dependencias de producción, lockfile fijado (`package-lock.json`), `npm audit --omit=dev` en CI, CSP estricta sin `unsafe-inline` en scripts ni `unsafe-eval`. | Pipeline CI (SCA) + revisión de lockfile y CSP. |

---

## 3. Riesgos Residuales Aceptados (MVP)

1. **Sin cifrado local en reposo ni bloqueo por PIN:** aceptado conscientemente por el alcance MVP (solo un dispositivo personal); mitigado con *modo discreto* y documentado para posible incorporación en v1.x.
2. **Dependencia opcional de API pública comunitaria (`DolarApi`):** mitigada por timeout corto, validación estricta, confirmación de variación y edición manual 100% offline.
