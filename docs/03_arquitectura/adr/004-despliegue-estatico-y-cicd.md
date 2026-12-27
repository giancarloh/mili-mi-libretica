# ADR-004: Empaquetado Estático, Despliegue Seguro y CI/CD

- **Estado:** Propuesto (pendiente de aprobación en Gate 3)
- **Fecha:** 2026-12-27
- **Contexto relacionado:** `NFR-07` (`SLA >= 99,9%`), `NFR-08` (actualizaciones sin caída), `NFR-11` (HTTPS, HSTS, CSP), adaptación del Playbook (`infra/`, `Dockerfile`, `CI/CD`).

## Contexto

**Mili - Mi Libretica** produce un artefacto estático inmutable (`dist/`). El Playbook exige entorno reproducible con un solo comando (`Dockerfile` + `docker-compose.yml`), pipelines CI/CD, IaC en `infra/`, endpoints `/health` y `/ready`, y plan de rollback en `< 5` minutos.

## Opciones Evaluadas

| Opción | Ventajas | Desventajas / Trade-offs |
|---|---|---|
| **A. Artefacto estático inmutable agnóstico + `Dockerfile` (Nginx Alpine sin root) local + configuración de cabeceras para hosting estático CDN (ej. Cloudflare Pages / GitHub Pages)** | Costo USD 0/mes en capas gratuitas, `SLA >= 99,9%`, HTTPS automático, rollback instantáneo al artefacto/deploy previo en `< 1 min`, cero servidores que parchar. | GitHub Pages no permite cabeceras HTTP personalizadas (`CSP`/`HSTS`) tan flexibles como Cloudflare Pages / Nginx; por eso se incluye `_headers` y `<meta http-equiv="Content-Security-Policy">` como defensa en profundidad. |
| **B. Contenedor Nginx en Cloud Run / VPS** | Control total de cabeceras HTTP y `/health` dinámico. | Overhead operativo innecesario y posible costo cuando el sitio es 100% estático; requiere cuenta cloud configurada. |
| **C. Servidor Node/Express sirviendo estáticos** | Familiar para apps SSR. | Superficie de ataque mayor, consumo de memoria y mantenimiento innecesario sin APIs propias. |

## Decisión Tomada

Se adopta **Opción A**:
1. **Local / reproducible (Fase 4):** `Dockerfile` multi-etapa (compilación Node → servidor estático `nginxinc/nginx-unprivileged:alpine`) + `docker-compose.yml` sirviendo `dist/` con cabeceras de seguridad y rutas `/health` y `/ready` respondiendo `200 OK` (`{"status":"ok"}`), más archivo estático `health.json` en `dist/`.
2. **CI/CD (`.github/workflows/ci.yml` y `cd.yml`):** el mismo artefacto compilado en CI (`dist/`) pasa linting, tipado estricto, SAST/SCA (`npm audit`), pruebas unitarias/integración/E2E y auditoría de tamaño `<= 250 KB` gzip, y se promociona sin recompilar a Staging/Producción en el hosting estático elegido al conectar el repositorio remoto.
3. **IaC (`infra/`):** configuración declarativa de cabeceras (`_headers`, `nginx.conf`), política CSP/HSTS, configuración de caché del Service Worker (`sw.js` con `Cache-Control: no-cache`, assets con hash `immutable`) y guía de Terraform/OpenTofu mínima opcional para proveedor DNS/hosting si se conecta una cuenta cloud.
4. **Rollback (`< 5 min`):** al ser un artefacto inmutable sin BD remota, revertir consiste en promover la release/deploy anterior en el CDN estático o `git revert` + pipeline; el Service Worker aplica la versión previa sin borrar los datos locales en IndexedDB (`Expand & Contract` en esquema).

## Consecuencias / Trade-offs

- **Positivas:** infraestructura mínima, económica, segura, reproducible localmente y reversible en segundos/minutos.
- **Negativas / Riesgos:** el despliegue remoto real queda desacoplado hasta que el usuario conecte un repositorio/hosting remoto (GitHub Pages, Cloudflare Pages u otro); mientras tanto, `Dockerfile` y `ci.yml`/`cd.yml` quedan listos y verificables localmente.
