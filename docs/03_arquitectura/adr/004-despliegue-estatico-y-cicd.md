# ADR-004: Empaquetado Estático, GitHub + Cloudflare Pages y CI/CD

- **Estado:** Aprobado (Gate 3 — decisión explícita de usuario: GitHub + Cloudflare Pages sin costo de hosting)
- **Fecha:** 2026-12-27
- **Contexto relacionado:** `NFR-07` (`SLA >= 99,9%`), `NFR-08` (actualizaciones sin caída), `NFR-11` (HTTPS, HSTS, CSP), adaptación del Playbook (`infra/`, `Dockerfile`, `CI/CD`).

## Contexto

**Mili - Mi Libretica** produce un artefacto estático inmutable (`dist/`). El usuario requiere alojar el código en **GitHub** sin pagar hosting y publicarlo automáticamente mediante **Cloudflare Pages** (capa gratuita), manteniendo el entorno reproducible local (`Dockerfile` + `docker-compose.yml`), pipelines CI/CD, IaC en `infra/`, `/health` y `/ready`, y plan de rollback en `< 5` minutos.

## Opciones Evaluadas

| Opción | Ventajas | Desventajas / Trade-offs |
|---|---|---|
| **A. Repositorio GitHub + Cloudflare Pages (capa gratuita) + `Dockerfile` Nginx local** | Costo USD 0/mes con ancho de banda ilimitado para estáticos, HTTPS automático, soporte nativo de archivo `public/_headers` (`CSP`, `HSTS`, `Cache-Control` por ruta), *Preview Deployments* automáticos por PR y rollback a despliegues anteriores en 1 clic (`< 1 min`). | Requiere asociar el repositorio de GitHub a Cloudflare Pages (o usar acción de Wrangler/Pages en CD con tokens en GitHub Secrets). |
| **B. GitHub Pages** | Directamente en GitHub sin crear otra cuenta. | No soporta cabeceras HTTP personalizadas (`CSP`/`HSTS`/`Cache-Control: no-cache` para `sw.js`). |
| **C. Contenedor Nginx en Cloud Run / VPS** | Control total de servidor y `/health` dinámico. | Overhead operativo innecesario y posible costo; no aprovecha CDN estático gratuito. |

## Decisión Tomada

Se adopta **Opción A — GitHub + Cloudflare Pages (gratuito)**:
1. **Local / reproducible (Fase 4):** `Dockerfile` multi-etapa (compilación Node → servidor estático `nginxinc/nginx-unprivileged:alpine`) + `docker-compose.yml` sirviendo `dist/` con cabeceras de seguridad idénticas a Cloudflare Pages y rutas `/health` y `/ready` respondiendo `200 OK` (`{"status":"ok"}`), más archivo estático `public/health.json` (copiado a `dist/health.json`).
2. **Cloudflare Pages (`public/_headers` + `infra/cloudflare-pages/`):**
   - `/*`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=31536000; includeSubDomains`, y `Content-Security-Policy` restrictiva (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://ve.dolarapi.com; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`).
   - `/assets/*`: `Cache-Control: public, max-age=31536000, immutable`.
   - `/sw.js`, `/registerSW.js`, `/index.html`, `/health.json`: `Cache-Control: no-cache, must-revalidate`.
3. **CI/CD (`.github/workflows/ci.yml` y `cd.yml`):**
   - `ci.yml` en cada PR y push a `main`: lint, format check, `tsc --noEmit`, `npm audit --omit=dev`, pruebas unitarias/integración/E2E, build `dist/` y verificación del presupuesto `<= 250 KB` gzip.
   - `cd.yml`: soporta promoción del artefacto `dist/` a Cloudflare Pages vía `cloudflare/wrangler-action` (o integración nativa GitHub → Cloudflare Pages documentada en `docs/06_operaciones/runbooks.md`, usando **un solo método** activo para evitar despliegues duplicados).
   - **Nota sobre GitHub remoto:** las acciones `cd.yml` no requieren que el usuario pague hosting; los secretos (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) solo se configuran en GitHub Secrets si se opta por despliegue vía GitHub Actions en lugar de la integración Git directa de Cloudflare Pages.
4. **Rollback (`< 5 min`):** rollback instantáneo en el panel de Cloudflare Pages al despliegue inmutable anterior (`< 1 min`) o `git revert` + despliegue automático; IndexedDB mantiene compatibilidad hacia atrás con *Expand & Contract*.

## Consecuencias / Trade-offs

- **Positivas:** hosting gratuito de alta disponibilidad (`SLA >= 99,9%`), cabeceras HTTP de seguridad completas, previews por PR y despliegue casi cero-fricción.
- **Negativas / Riesgos:** `style-src 'unsafe-inline'` se evitará si Vite/React no inyectan estilos inline o se documenta estrictamente si se usa en barras de progreso dinámicas (preferir clases CSS / `style` vía DOM o evaluar nonce/hash; mejor aún evitar `<style>` inline y ajustar CSP a `style-src 'self'` si todas las propiedades dinámicas se pasan vía CSS custom properties desde JS — se validará en Fase 4/5!).
