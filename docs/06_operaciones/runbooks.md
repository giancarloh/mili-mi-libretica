# Runbooks Operativos — Mili (Mi Libretica)

---

## Runbook 1: Subir a GitHub y Desplegar en Cloudflare Pages (Costo USD 0)

1. **Crear repositorio vacío en GitHub** (público o privado), por ejemplo `mili-mi-libretica`.
2. **Conectar y subir el código local:**
   ```bash
   git remote add origin https://github.com/<TU-USUARIO>/mili-mi-libretica.git
   git push -u origin main
   ```
3. **Asociar a Cloudflare Pages (capa gratuita):**
   - Entra a Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
   - Selecciona tu repositorio `mili-mi-libretica` y la rama de producción `main`.
   - Configura:
     - **Build command:** `npm run build`
     - **Build output directory:** `dist`
     - **Environment variable:** `NODE_VERSION = 22`
   - Pulsa **Save and Deploy**. En ~1 minuto tendrás tu URL HTTPS `https://<proyecto>.pages.dev` con **Preview Deployments** automáticos en cada Pull Request.
4. **Verificación post-despliegue:**
   ```bash
   curl -fsSL "https://<proyecto>.pages.dev/health.json"
   curl -fsSI "https://<proyecto>.pages.dev/" | grep -iE "content-security-policy|strict-transport-security"
   ```
5. **Nota:** Si usas la integración Git nativa de Cloudflare Pages, **no** configures `CLOUDFLARE_API_TOKEN` en `.github/workflows/cd.yml` para evitar despliegues duplicados.

---

## Runbook 2: Rollback en `< 5` Minutos

1. **Opción más rápida (< 1 min) — Panel de Cloudflare Pages:**
   - Ve a **Workers & Pages** → `mili-mi-libretica` → **Deployments**.
   - Localiza el último despliegue estable anterior → menú (`...`) → **Rollback to this deployment**.
2. **Opción Git (< 3 min):**
   ```bash
   git revert <COMMIT_DEFECTUOSO> --no-edit
   git push origin main
   ```
3. **Verificación:** confirmar `GET /health.json` (`200 OK`) y probar recarga en un dispositivo. Los datos locales en `IndexedDB` **no** se pierden gracias al patrón *Expand & Contract*.

---

## Runbook 3: Indisponibilidad o Cambio de Contrato de DolarApi Venezuela

- **Síntoma:** botón *"Actualizar tasa"* devuelve error HTTP, timeout o mensaje de payload inválido.
- **Impacto:** ninguno sobre funciones core; la edición manual offline sigue funcionando al 100%.
- **Diagnóstico:**
  ```bash
  curl -i -H "Origin: https://<proyecto>.pages.dev" https://ve.dolarapi.com/v1/dolares/oficial
  ```
  Revisar `access-control-allow-origin` y los campos `promedio`, `venta`, `fechaActualizacion`.
- **Resolución:**
  1. Si es caída temporal, informar que usen carga manual hasta que el servicio vuelva.
  2. Si cambió el contrato o CORS, actualizar únicamente `src/infrastructure/dolarApiClient.ts` y `src/domain/validation.ts` (puerto `RateProvider`), actualizar `docs/03_arquitectura/openapi.yaml` y añadir test de regresión.

---

## Runbook 4: Restauración de Respaldos JSON y Recuperación Local

- **Síntoma:** usuaria cambió de teléfono o limpió datos del navegador.
- **Pasos:**
  1. Abrir Mili → **Libreta** → **Importar respaldo JSON**.
  2. Seleccionar el último archivo `mili-respaldo-YYYY-MM-DD.json`.
  3. Revisar conteo previo y elegir:
     - **Fusionar sin duplicar (por ID)** si ya anotó gastos nuevos en ese teléfono.
     - **Reemplazar todo** si el teléfono está limpio o desea volver exactamente al estado del archivo.
- **Soporte técnico sin PII:** si hay un fallo persistente, pedir el archivo descargable desde *"Descargar diagnóstico técnico (sin datos privados)"* (`mili-diagnostico.json`), el cual omite montos, notas y contrapartes.

---

## Runbook 5: Actualización de Secretos / Tokens CI

- El MVP **no** usa secretos en tiempo de ejecución ni en `dist/`.
- Si se habilita `.github/workflows/cd.yml` con GitHub Actions, rotar `CLOUDFLARE_API_TOKEN` cada 90 días en **Cloudflare Profile → API Tokens** (permiso mínimo: `Cloudflare Pages: Edit`) y actualizar en **GitHub → Settings → Secrets and variables → Actions**.
