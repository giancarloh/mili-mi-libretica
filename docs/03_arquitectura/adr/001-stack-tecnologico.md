# ADR-001: Stack Tecnológico Cliente y Build

- **Estado:** Propuesto (pendiente de aprobación en Gate 3)
- **Fecha:** 2026-12-27
- **Contexto relacionado:** `NFR-01` (`<= 250 KB` gzip), `NFR-02` (`LCP <= 2,5 s` / `<= 1,0 s` offline), `NFR-03` (`INP <= 200 ms`), `NFR-22` (WCAG 2.1 AA), `NFR-24` (Chrome Android / Safari iOS).

## Contexto

Necesitamos un stack cliente para construir **Mili - Mi Libretica** como PWA estática *local-first* y *mobile-first*, ligera para teléfonos de gama baja, con tipado estricto, excelente soporte de pruebas automatizadas y bajo costo de mantenimiento a futuro.

## Opciones Evaluadas

| Opción | Ventajas | Desventajas / Trade-offs | Estimación bundle inicial (gzip) |
|---|---|---|---|
| **A. React 19 + TypeScript + Vite + CSS nativo con Custom Properties + `vite-plugin-pwa`** | Ecosistema maduro y ampliamente conocido por humanos y agentes; excelente soporte de accesibilidad y pruebas (`Vitest` + Testing Library + Playwright); cero dependencia de librerías pesadas de UI/CSS. | Runtime ligeramente mayor que Preact o Vanilla JS. | ~75–110 KB gzip *(holgado bajo 250 KB)* |
| **B. Preact + TypeScript + Vite + CSS nativo + `vite-plugin-pwa`** | Runtime diminuto (~3–4 KB gzip); API casi idéntica a React; excelente rendimiento en móviles de gama muy baja. | Pequeñas fricciones de compatibilidad con algunas librerías del ecosistema React; menor familiaridad en equipos futuros. | ~35–55 KB gzip |
| **C. Vanilla TypeScript + Vite + Web Components / DOM directo** | Bundle mínimo posible (~15–25 KB gzip) y cero dependencias de framework. | Mayor código repetitivo para estados reactivos, modales accesibles, focus traps y listas sincronizadas; mayor riesgo de bugs de UI/a11y. | ~15–30 KB gzip |

## Decisión Tomada

Se propone **Opción A: React 19 + TypeScript (modo `strict`) + Vite + CSS nativo modular (custom properties) + `vite-plugin-pwa` (Workbox)**, **sin** añadir frameworks pesados de UI, ni librerías de gráficos pesadas (las barras de progreso y resúmenes usan HTML/CSS/SVG accesible nativo), ni librerías de estado externas (el estado reactivo vive en hooks + repositorio Dexie).

- **Validación en fronteras:** validadores de esquema estrictos en TypeScript (o `zod` / librería ligera evaluada por peso exacto en Fase 4 verificando `NFR-01 <= 250 KB` gzip).
- **Enrutamiento:** navegación ligera por pestañas/estado + `hash` (`#inicio`, `#movimientos`, `#pendientes`, `#libreta`) para garantizar funcionamiento offline inmediato en cualquier hosting estático sin reescrituras complejas de rutas del servidor.
- **Pruebas:** `Vitest` (unitarias e integración), `Playwright` (E2E móvil + offline + accesibilidad básica) y `ESLint` + `Prettier`.

## Consecuencias / Trade-offs

- **Positivas:** alta velocidad de desarrollo y mantenimiento, tipado fuerte de extremo a extremo, fácil onboarding de cualquier desarrollador o agente y cumplimiento amplio de `NFR-01`–`NFR-03` y `NFR-22`.
- **Negativas / Riesgos:** el bundle base es ~40–60 KB mayor que Preact; se mitigará vigilando el límite `<= 250 KB` gzip automáticamente en CI (`Fase 5` / `Fase 7`).
- **Reversibilidad:** al mantener `src/domain/` y `src/application/` puros e independientes de React, la UI podría migrarse a Preact o a otro framework sin reescribir reglas de negocio ni datos.
