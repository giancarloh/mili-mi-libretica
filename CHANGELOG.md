# Changelog

Todos los cambios notables en **Mili - Mi Libretica** se documentarán en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y este proyecto sigue [Versionado Semántico](https://semver.org/lang/es/).

## [0.1.0] — 2026-12-27

### Added
- **Fases 1–3 (Playbook SDLC):** `project_charter.md`, `mvp_scope.md`, `risk_matrix.md`, `domain_glossary.md` (`RD-01`–`RD-10`), `functional_requirements.md` (`US-01`–`US-19` Gherkin + MoSCoW), `non_functional_requirements.md` (`NFR-01`–`NFR-25`), `ux_flows.md`, `architecture_c4.md`, `database_schema.md`, `openapi.yaml` (3.1.0), `threat_model_stride.md` y ADRs `001`–`004` (GitHub + Cloudflare Pages gratuito).
- **Fase 4 (Desarrollo):**
  - Dominio puro con aritmética monetaria exacta en enteros y `BigInt` (`RD-02`), parseo `es-VE` (`RD-09`), ciclos mensuales/corte/quincenal (`RD-08`), plan de cuotas tipo Cashea (`RD-04`), validación estricta de `RespaldoJSON` con protección contra *Prototype Pollution*, serializador CSV seguro (`RD-10`) y generador RFC 5545 `.ics`.
  - Infraestructura local-first con `IndexedDB` vía `Dexie v4` (13 object stores, índices compuestos, semilla idempotente), cliente `DolarApiClient` (timeout `<= 6 s`, `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`), `FileAdapter` y logger estructurado JSON sin PII.
  - Casos de uso transaccionales: tasas manuales + propuesta externa con alerta `> 20%`, categorías con archivado lógico, movimientos con tasa congelada y reversión atómica (`RD-07`), resumen separado real vs. pendiente (`RD-03`), gastos fijos `POR_CONFIRMAR`, cuotas, deudas bilaterales con tolerancia `0,01` y respaldos *Reemplazar*/*Fusionar*.
  - UI *mobile-first* *"Libretica Moderna"* (WCAG 2.1 AA, `<dialog>` nativo, `<progress>` nativo, cero estilos inline para CSP estricta, modo discreto con `"Monto oculto"`, actualización PWA controlada).
  - Empaquetado reproducible con `Dockerfile` no-root (`nginx-unprivileged`), `docker-compose.yml`, `infra/nginx.conf` (`/health`, `/ready`), `public/health.json` y `public/_headers`.
- **Fase 5 (QA):** suites unitarias, de integración, rendimiento (`5.000` movimientos + restauración), E2E offline/seguridad (Playwright), script `scripts/check-bundle.mjs` (`NFR-01`) y `docs/05_qa/qa_report.md`.
- **Fases 6–8 (Documentación, CI/CD y Observabilidad):** `README.md` verificado, `.github/workflows/ci.yml`, `.github/workflows/cd.yml`, `.github/dependabot.yml`, `infra/cloudflare-pages/README.md`, `infra/monitoring/alerts.md`, `docs/06_operaciones/runbooks.md` y `docs/06_operaciones/postmortems/template.md`.
