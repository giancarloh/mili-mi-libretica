# Requisitos No Funcionales (NFRs) — Mili (Mi Libretica)

> **Estado:** Borrador para aprobación de Gate 2 (Fase 2: Análisis de Requisitos)  
> **Versión:** 0.2.0  
> **Fecha:** 2026-12-27

Todos los requisitos de este documento son **cuantificados y verificables**. Ningún criterio subjetivo sin métrica se considera válido.

---

## 1. Rendimiento y Eficiencia (Móvil Gama Media/Baja)

Entorno de referencia para mediciones: móvil Android simulado gama media/baja (`CPU slowdown 4x`, viewport `390×844`) y red `Slow 4G` para primera carga; modo *offline* para cargas subsecuentes.

| ID | Atributo | Métrica cuantificada y umbral objetivo | Método de verificación |
|---|---|---|---|
| NFR-01 | **Peso de primera carga (bundle precacheado)** | `<= 250 KB` comprimido (`gzip`/`brotli`) para HTML + CSS + JS inicial (sin contar íconos PWA opcionales de alta resolución). | Análisis de artefacto de build en CI (`Fase 5` / `Fase 7`). |
| NFR-02 | **Carga visual inicial (LCP / FCP)** | `FCP <= 1,8 s` y `LCP <= 2,5 s` en primera carga `Slow 4G`; `LCP <= 1,0 s` abriendo desde caché *offline*. | Auditoría automatizada de rendimiento (Core Web Vitals / Lighthouse). |
| NFR-03 | **Interactividad y estabilidad visual** | `INP <= 200 ms` (p95 en taps de formularios/navegación) y `CLS <= 0,10`. | Auditoría de rendimiento + pruebas E2E móviles. |
| NFR-04 | **Latencia de operaciones locales** | Lectura, filtrado de ciclo y cálculo de resumen: `p95 <= 100 ms` con `5.000` movimientos almacenados. Guardado de un movimiento o abono: `p95 <= 100 ms`. | Benchmark automatizado en `tests/performance/` con datos sintéticos (`5.000` y `10.000` registros). |
| NFR-05 | **Flujo crítico de registro** | `<= 10 s` y `<= 5` interacciones táctiles desde Inicio lista para guardar un gasto típico (validando KPI-01). | Prueba E2E temporizada + recorrido UAT. |

---

## 2. Disponibilidad y Resiliencia Offline

| ID | Atributo | Métrica cuantificada y umbral objetivo | Método de verificación |
|---|---|---|---|
| NFR-06 | **Disponibilidad offline local** | `100%` de los flujos core (`US-01`, `US-03`–`US-18` excepto la descarga opcional de API externa `US-02`) operativos sin red tras la primera carga completa. | Pruebas E2E con contexto *offline* (modo avión simulado). |
| NFR-07 | **Disponibilidad del alojamiento estático** | `SLA >= 99,9%` mensual para servir la primera carga y actualizaciones (propio de alojamiento estático gestionado HTTPS; se verificará el proveedor en Fase 3). | Monitoreo sintético HTTP `/health` (o URL raíz + manifiesto) tras despliegue. |
| NFR-08 | **Ventana de mantenimiento y actualizaciones** | `0 s` de indisponibilidad percibida para usuarias con la app ya instalada; las actualizaciones de versión se activan **solo** tras confirmación de la usuaria o en nueva apertura limpia (nunca recargan abruptamente un formulario activo). | Prueba E2E de ciclo de vida de actualización PWA. |
| NFR-09 | **Tolerancia a fallo externo (API BCV)** | Timeout máximo de petición externa: `<= 6 s`; `0` bloqueos de UI si la API falla, cambia contrato o tarda. | Pruebas de integración con mocks de error HTTP 500, CORS, timeout y JSON corrupto. |

---

## 3. Seguridad, Privacidad y Cumplimiento

> **Contexto normativo:** Al no haber backend, cuentas de usuario, tarjetas ni procesamiento de pagos, **no aplica** PCI-DSS ni autenticación de servidor en el MVP. Se adopta el principio de **minimización y soberanía local de datos** alineado con buenas prácticas de GDPR/LFPDPPP (los datos nunca salen del dispositivo salvo exportación manual explícita por la usuaria).

| ID | Atributo | Métrica / Control cuantificado | Método de verificación |
|---|---|---|---|
| NFR-10 | **Transmisión cero de PII y finanzas** | `0` peticiones salientes con datos de movimientos, notas, montos, deudas o identificadores de usuaria. La única petición de red opcional en runtime (`US-02`) es una lectura `GET` anónima sin parámetros personales ni cookies. | Prueba E2E inspeccionando todas las solicitudes de red capturadas. |
| NFR-11 | **Transporte y cabeceras HTTP seguras** | `100%` servido bajo `HTTPS` (`HSTS`), `Content-Security-Policy` restrictiva (sin `unsafe-eval`, orígenes `connect-src` acotados a `'self'` + endpoint público de tasa BCV), `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`. | Revisión de configuración en `infra/` + prueba post-despliegue con verificación de cabeceras. |
| NFR-12 | **Prevención XSS y sanitización** | `0` usos de inserción HTML sin escapar con datos de usuaria o API externa; `0` hallazgos altos/críticos en análisis estático (SAST). | Linter de seguridad / SAST + pruebas unitarias e integración con payloads `<script>` y comillas en notas, categorías y contrapartes. |
| NFR-13 | **Prevención CSV Formula Injection** | `100%` de celdas de texto libre iniciadas en `=`, `+`, `-`, `@`, `\t` o `\r` neutralizadas al exportar CSV (`RD-10`). | Pruebas unitarias sobre exportador CSV. |
| NFR-14 | **Validación estricta de fronteras** | `100%` de entradas externas (respuesta de API BCV y archivo JSON de importación) validadas contra esquema estricto antes de tocar el estado local; `0` mutaciones parciales ante error. | Pruebas unitarias e integración con archivos malformados y respuestas truncadas. |
| NFR-15 | **Higiene de dependencias (SCA)** | `0` vulnerabilidades conocidas de severidad **Crítica** o **Alta** en dependencias de producción al liberar. | Auditoría automatizada de dependencias en CI. |
| NFR-16 | **Privacidad visual** | Al activar `modo_discreto`, `100%` de los importes visibles en pantalla se enmascaran y no son leídos en voz alta por lectores de pantalla (`US-16`). | Prueba E2E verificando DOM visible y atributos accesibles. |

---

## 4. Escalabilidad Local, Persistencia y Respaldos (RPO / RTO)

| ID | Atributo | Métrica cuantificada y umbral objetivo | Método de verificación |
|---|---|---|---|
| NFR-17 | **Capacidad de almacenamiento local** | Soportar como mínimo **5 años de uso doméstico continuo** (`10.000` movimientos, `50` gastos fijos, `200` deudas/cuotas y `1.000` registros de historial de tasas) ocupando `<= 10 MB` sin degradar `NFR-04` más allá de `p95 <= 150 ms`. | Prueba de estrés sintética en `tests/performance/`. |
| NFR-18 | **Persistencia y cuota** | Solicitar almacenamiento persistente del navegador cuando esté soportado y mostrar aviso de respaldo si `uso_cuota >= 80%` o han pasado `> 7` días sin exportar JSON (`US-18`). | Prueba unitaria de lógica de alerta + verificación manual en navegadores objetivo. |
| NFR-19 | **RPO (Punto Objetivo de Recuperación)** | `RPO = 0` para cambios ya guardados en el mismo dispositivo (escritura duradera inmediata al confirmar). `RPO <= 7 días` ante pérdida/daño físico o purga total del navegador si la usuaria atiende el recordatorio semanal de respaldo JSON. | Verificación de persistencia tras recarga/cierre + verificación de disparo de alerta a los `7` días. |
| NFR-20 | **RTO (Tiempo Objetivo de Recuperación)** | `RTO <= 2 minutos` desde abrir la app limpia en otro dispositivo hasta restaurar un `RespaldoJSON` completo de `10.000` registros (el parseo, validación e inserción local deben tardar `<= 5 s`). | Benchmark automatizado de restauración con dataset de `10.000` movimientos. |
| NFR-21 | **Evolución de esquema (migraciones)** | `100%` de respaldos de versiones `MAJOR` anteriores soportadas migran de forma idempotente y sin pérdida de datos; versiones futuras desconocidas se rechazan con mensaje claro. | Pruebas de integración con fixtures de `schema_version` históricas e inválidas. |

---

## 5. Accesibilidad, Compatibilidad y Localización

| ID | Atributo | Métrica cuantificada y umbral objetivo | Método de verificación |
|---|---|---|---|
| NFR-22 | **Accesibilidad web (WCAG 2.1 AA)** | Contraste `>= 4,5:1` en texto normal y `>= 3,0:1` en texto grande/controles UI; áreas táctiles `>= 44×44 px`; `100%` de controles etiquetados para lector de pantalla y operables por teclado; información de estado (ej. presupuesto excedido) nunca comunicada solo por color. | Auditoría automatizada de accesibilidad + revisión manual de foco y contraste (`Fase 3` y `Fase 5`). |
| NFR-23 | **Responsividad mobile-first** | `0` desbordamiento horizontal (`scrollWidth <= clientWidth`) desde `320 px` hasta `430 px` de ancho (móvil), más adaptación legible en `768 px` (tablet) y `1280 px` (escritorio). | Pruebas E2E en múltiples viewports. |
| NFR-24 | **Compatibilidad de navegadores** | Soporte verificado para las últimas 2 versiones mayores de **Chrome en Android** y **Safari en iOS** (incluyendo instalación en pantalla de inicio), más navegadores modernos de escritorio (Chrome, Firefox, Safari, Edge). | Matriz de pruebas E2E/UAT en motores equivalentes y checklist de iOS Safari. |
| NFR-25 | **Localización `es-VE`** | `100%` de textos, errores y etiquetas en español de Venezuela claro (sin tecnicismos contables innecesarios); fechas `DD/MM/AAAA`; formatos `1.234,56 Bs.` y `\$1.234,56` (o `1.234,56 USD`); teclado numérico cómodo con aceptación de `,` y `.`. | Revisión de copy y pruebas unitarias de formateo/parseo (`RD-09`). |
