# Mili — Mi Libretica

PWA *local-first* y *mobile-first* en español de Venezuela (`es-VE`) para llevar el control cotidiano de gastos del hogar en bolívares (`Bs.`) y dólares (`USD`), inspirada en la libreta o agendita de casa.

- **100% local y offline-first:** sin cuentas, sin publicidad, sin servidores propios y con `0` envío de datos financieros o PII.
- **Multimoneda realista:** tasas **BCV** y **Personalizada** editables manualmente offline, actualización opcional bajo demanda vía [DolarApi Venezuela](https://dolarapi.com/docs/venezuela/) (`ve.dolarapi.com`) y **tasa histórica congelada** por movimiento.
- **Diseñada para Venezuela:** Pago Móvil, Efectivo Bs./USD, Punto/Tarjeta, Zelle, Binance/USDT, ciclo **quincenal** (`1–15` / `16–fin`) o **mensual** (calendario o corte `1..28`), gastos fijos *"Por confirmar"*, compras en cuotas tipo **Cashea** y deudas/fiado bilaterales con abonos parciales multimoneda.
- **Respaldo y privacidad:** exportación/importación **JSON** versionado (*Fusionar por ID* o *Reemplazar*), exportación **CSV** segura, recordatorios `.ics` para el calendario del móvil y **modo discreto** en un toque.
- **Hosting gratuito:** lista para subir a **GitHub** y publicar sin costo en **Cloudflare Pages** (cabeceras CSP/HSTS/caché incluidas en `public/_headers`).

---

## Prerrequisitos

- Node.js `>= 22` y `npm` `>= 10`
- *(Opcional)* Docker y Docker Compose para vista previa estática reproducible idéntica a producción.

## Instalación y ejecución local (copiar y pegar)

```bash
npm ci
cp .env.example .env
npm run dev
```

## Vista previa reproducible con Docker (un comando)

```bash
docker compose up --build
```

Disponible en `http://localhost:8080` con rutas de salud `/health`, `/ready` y `/health.json`.

## Variables de entorno

| Variable | Uso | Valor por defecto |
|---|---|---|
| `VITE_DOLAR_API_URL` | Endpoint público opcional para consultar tasa oficial BCV (solo lectura, sin cookies) | `https://ve.dolarapi.com/v1/dolares/oficial` |

*(No se requiere ninguna clave API ni secreto en tiempo de ejecución.)*

## Comandos de calidad y pruebas

```bash
npm run typecheck      # Verificación estricta TypeScript
npm run lint           # ESLint (reglas de seguridad + hooks)
npm run format:check   # Prettier
npm test               # Pruebas unitarias, integración y benchmarks (Vitest + fake-indexeddb)
npm run build          # Compila artefacto estático inmutable en dist/
npm run audit:bundle   # Verifica presupuesto NFR-01 (<= 250 KB gzip)
npm run test:e2e       # Pruebas End-to-End móvil y offline (Playwright)
npm audit --omit=dev   # Auditoría SCA de dependencias de producción
```

## Publicar gratis en GitHub + Cloudflare Pages

Consulta la guía paso a paso (y rollback en `< 5` minutos) en [docs/06_operaciones/runbooks.md](docs/06_operaciones/runbooks.md).

## Documentación del Playbook SDLC

- **Fase 1 — Planificación y Viabilidad**
  - [Project Charter](docs/01_planificacion/project_charter.md)
  - [Alcance del MVP](docs/01_planificacion/mvp_scope.md)
  - [Matriz de Riesgos](docs/01_planificacion/risk_matrix.md)
- **Fase 2 — Análisis de Requisitos**
  - [Glosario de Dominio y Reglas (`RD-01`–`RD-10`)](docs/02_requisitos/domain_glossary.md)
  - [Requisitos Funcionales (Gherkin + MoSCoW)](docs/02_requisitos/functional_requirements.md)
  - [Requisitos No Funcionales (`NFR-01`–`NFR-25`)](docs/02_requisitos/non_functional_requirements.md)
- **Fase 3 — UX/UI y Arquitectura**
  - [Flujos UX y Accesibilidad WCAG 2.1 AA](docs/03_arquitectura/ux_flows.md)
  - [Arquitectura C4 (Mermaid)](docs/03_arquitectura/architecture_c4.md)
  - [Modelo de Datos IndexedDB](docs/03_arquitectura/database_schema.md)
  - [Contrato OpenAPI 3.1](docs/03_arquitectura/openapi.yaml)
  - [Modelado de Amenazas STRIDE](docs/03_arquitectura/threat_model_stride.md)
  - ADRs: [001 Stack](docs/03_arquitectura/adr/001-stack-tecnologico.md) · [002 Almacenamiento y Aritmética](docs/03_arquitectura/adr/002-almacenamiento-local-y-aritmetica.md) · [003 Tasa BCV](docs/03_arquitectura/adr/003-integracion-tasa-bcv.md) · [004 GitHub + Cloudflare Pages](docs/03_arquitectura/adr/004-despliegue-estatico-y-cicd.md)
- **Fase 5 — QA y Seguridad:** [Reporte de QA](docs/05_qa/qa_report.md)
- **Fases 6–8 — Operaciones y Observabilidad:** [Runbooks](docs/06_operaciones/runbooks.md) · [Alertas/SLOs](infra/monitoring/alerts.md) · [Plantilla Post-mortem](docs/06_operaciones/postmortems/template.md) · [Cloudflare Pages](infra/cloudflare-pages/README.md)

## Registro de cambios

Ver [CHANGELOG.md](CHANGELOG.md).
