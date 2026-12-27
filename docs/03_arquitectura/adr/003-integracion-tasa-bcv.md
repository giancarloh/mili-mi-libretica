# ADR-003: Integración Opcional con DolarApi Venezuela para Tasa BCV

- **Estado:** Propuesto (pendiente de aprobación en Gate 3)
- **Fecha:** 2026-12-27
- **Contexto relacionado:** `US-02`, `R-02`, `NFR-09` (timeout `<= 6 s`), `NFR-10` (`0` PII saliente), `NFR-11` (`CSP connect-src`), `NFR-14`.

## Contexto

El sitio oficial del BCV no permite lecturas directas desde navegadores debido a restricciones CORS, y el MVP de **Mili** no cuenta con un backend ni proxy propio. Sin embargo, la usuaria desea un botón manual *"Actualizar tasa"* cuando tenga conexión, manteniendo edición manual 100% offline como camino principal.

## Opciones Evaluadas

| Opción | Ventajas | Desventajas / Trade-offs |
|---|---|---|
| **A. API pública estática `https://ve.dolarapi.com/v1/dolares/oficial` detrás de puerto `RateProvider`** | Gratuita, licencia MIT / código abierto, sin API keys ni registro, JSON estático servido en CDN de baja latencia, documentada con OpenAPI y pensada para consumo directo con `fetch`. | Servicio de terceros comunitario: podría cambiar formato, presentar retraso o caer temporalmente; no garantiza SLA contractual. |
| **B. Solo carga manual (cero integraciones)** | Cero dependencias externas y CSP completamente cerrada (`connect-src 'self'`). | Mayor fricción diaria para la usuaria al tener que consultar y teclear la tasa BCV. |
| **C. Worker/proxy propio contra `bcv.org.ve`** | Control total del contrato. | Requiere desplegar y mantener infraestructura de servidor, fuera del alcance del MVP *sin backend*. |

## Decisión Tomada

Se adopta **Opción A**: integrar `GET https://ve.dolarapi.com/v1/dolares/oficial` únicamente bajo demanda manual, encapsulado detrás de la interfaz `RateProvider` en `src/infrastructure/dolarApiClient.ts`:
- `AbortController` con timeout máximo de `6.000 ms` (`NFR-09`).
- Sin envío de cookies (`credentials: 'omit'`), sin parámetros de usuaria (`NFR-10`), `referrerPolicy: 'no-referrer'`.
- Validación estricta del JSON: tratar campos `null` como ausencia de dato (no como `0`), tomar `promedio` (o `venta` como fallback documentado) exigiendo número finito `> 0` y `<= 1.000.000.000`.
- Advertencia de confirmación explícita si la variación supera el `20%` respecto a la última tasa guardada (`US-02`).
- Nunca sobrescribir automáticamente al abrir la app ni bloquear la edición manual si la API falla o cambia CORS.
- CSP `connect-src 'self' https://ve.dolarapi.com`.

*(Nota: durante la Fase 5 / 7 se verificará en vivo el encabezado CORS devuelto por el endpoint. Si en algún momento la API restringe CORS o deja de estar disponible, la interfaz `RateProvider` permite sustituirla o desactivarla dejando la carga manual intacta.)*

## Consecuencias / Trade-offs

- **Positivas:** cero costo operativo, sin backend propio, UX cómoda para el día a día y riesgo de indisponibilidad totalmente contenido.
- **Negativas / Riesgos:** dependencia opcional de un tercero comunitario (mitigada por `R-02` y validación de variación/rango).
