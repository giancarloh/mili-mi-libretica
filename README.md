# Mili — Mi Libretica

PWA *local-first* y *mobile-first* para llevar el control cotidiano de gastos del hogar venezolano en bolívares (Bs.) y dólares (USD), inspirada en la libreta o agendita de casa.

## Estado del proyecto

**Fase actual:** Fase 3 — Diseño UX/UI y Arquitectura (en revisión de *Gate 3*).

Siguiendo la regla de oro del Playbook SDLC, **no se ha escrito código de producción** hasta aprobar la Fase 3 (ADRs, esquema de datos y contratos).

## Documentación

- **Fase 1 — Planificación y Viabilidad** *(Gate 1 aprobado)*
  - [Project Charter](docs/01_planificacion/project_charter.md)
  - [Alcance del MVP](docs/01_planificacion/mvp_scope.md)
  - [Matriz de Riesgos](docs/01_planificacion/risk_matrix.md)
- **Fase 2 — Análisis de Requisitos** *(Gate 2 aprobado)*
  - [Glosario de Dominio y Reglas](docs/02_requisitos/domain_glossary.md)
  - [Requisitos Funcionales (Gherkin + MoSCoW)](docs/02_requisitos/functional_requirements.md)
  - [Requisitos No Funcionales (NFRs)](docs/02_requisitos/non_functional_requirements.md)
- **Fase 3 — UX/UI y Arquitectura** *(Gate 3 en revisión)*
  - [Flujos de Usuario UX y Accesibilidad](docs/03_arquitectura/ux_flows.md)
  - [Arquitectura C4 (Mermaid)](docs/03_arquitectura/architecture_c4.md)
  - [Modelo de Datos IndexedDB](docs/03_arquitectura/database_schema.md)
  - [Contrato OpenAPI 3.1 (DolarApi + RespaldoJSON)](docs/03_arquitectura/openapi.yaml)
  - [Modelado de Amenazas STRIDE](docs/03_arquitectura/threat_model_stride.md)
  - ADRs: [001 Stack](docs/03_arquitectura/adr/001-stack-tecnologico.md) · [002 Almacenamiento y Aritmética](docs/03_arquitectura/adr/002-almacenamiento-local-y-aritmetica.md) · [003 Tasa BCV](docs/03_arquitectura/adr/003-integracion-tasa-bcv.md) · [004 Despliegue y CI/CD](docs/03_arquitectura/adr/004-despliegue-estatico-y-cicd.md)
- **Fases 4–8 — Desarrollo, QA, Documentación viva, CI/CD y Observabilidad:** pendientes de Gate 3.

## Estructura del repositorio

```text
/
├── docs/
│   ├── 01_planificacion/       # Project Charter, MVP, Matriz de Riesgos
│   ├── 02_requisitos/          # Glosario, RF (Gherkin + MoSCoW), NFRs
│   ├── 03_arquitectura/        # Flujos UX, C4 (Mermaid), ADRs, ERD, OpenAPI, STRIDE
│   ├── 05_qa/                  # Planes de prueba y reporte de QA/seguridad
│   └── 06_operaciones/         # Runbooks y post-mortems
├── infra/                      # Configuración de despliegue estático y monitoreo
├── src/                        # Código fuente de la PWA (a partir de Fase 4)
├── tests/                      # Pruebas unitarias, integración, E2E y rendimiento
├── .github/workflows/          # Pipelines CI/CD
├── CHANGELOG.md
└── README.md
```

## Registro de cambios

Ver [CHANGELOG.md](CHANGELOG.md).
