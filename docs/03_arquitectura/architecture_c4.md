# Arquitectura de Software (Modelo C4) — Mili (Mi Libretica)

> **Estado:** Borrador para aprobación de Gate 3 (Fase 3: UX/UI y Arquitectura)  
> **Versión:** 0.3.0  
> **Fecha:** 2026-12-27  
> **Estilo arquitectónico:** **Monolito Modular Cliente (PWA Estática *Local-First*)**

---

## 1. Justificación del Estilo Arquitectónico

De acuerdo con los requisitos (`NFR-01`–`NFR-25`) y el alcance aprobado del MVP (100% local en el dispositivo, sin cuentas, sin sincronización remota ni backend propio), el estilo más simple, confiable y libre de sobre-ingeniería es un **Monolito Modular en el cliente** empaquetado como **PWA estática**.

- **Por qué no microservicios ni backend propio:** no existen procesos de servidor, colas, bases de datos compartidas ni multi-tenancy en el MVP. Añadir un servidor multiplicaría costo, latencia offline, superficie de ataque y complejidad operativa sin aportar valor a la usuaria.
- **Modularidad interna estricta:** la lógica de negocio/dominio (`domain/`) se mantiene como funciones puras desacopladas de React y de IndexedDB, permitiendo pruebas unitarias ultrarrápidas y una futura evolución a sincronización en nube (v2) reemplazando únicamente la capa de adaptadores.

---

## 2. Nivel C4 — Contexto del Sistema (L1)

```mermaid
flowchart TB
    usuaria["Usuaria Principal<br/>(Ama de casa venezolana)<br/>Smartphone Android / iOS"]
    mili["Mili - Mi Libretica<br/>(PWA Local-First)<br/>Control de gastos Bs./USD, ciclos,<br/>fijos, cuotas y deudas offline"]
    dolarapi["DolarApi Venezuela<br/>(API pública estática en CDN)<br/>Solo lectura opcional de tasa BCV"]
    calendario["Calendario Nativo del Móvil<br/>(Importación local de archivo .ics)"]
    archivos["Almacenamiento de Archivos /<br/>Hojas de Cálculo (Excel/Sheets)<br/>Respaldo JSON y exportación CSV"]

    usuaria -->|"Registra gastos, tasas,<br/>presupuestos y deudas (táctil, offline)"| mili
    mili -->|"GET opcional al pulsar 'Actualizar tasa'<br/>(HTTPS, sin PII ni cookies)"| dolarapi
    mili -->|"Descarga evento .ics local"| calendario
    mili -->|"Exporta/Importa JSON y exporta CSV"| archivos
```

---

## 3. Nivel C4 — Contenedores (L2)

```mermaid
flowchart TB
    usuaria["Usuaria Principal<br/>(Navegador Móvil / PWA Instalada)"]

    subgraph hosting["Hosting Estático HTTPS (CDN)"]
        static["Bundle Estático Mili<br/>HTML + CSS + JS (<= 250 KB gzip)<br/>manifest.webmanifest + íconos + health.json"]
    end

    subgraph dispositivo["Dispositivo de la Usuaria (100% Local)"]
        app["SPA Cliente (React 19 + TypeScript)<br/>Interfaz mobile-first y lógica de dominio"]
        sw["Service Worker (vite-plugin-pwa / Workbox)<br/>Precaché de assets para uso 100% offline<br/>y actualización controlada por la usuaria"]
        idb[("IndexedDB (vía Dexie v4)<br/>Almacenamiento persistente asíncrono<br/>(<= 10 MB para 5 años de uso)")]
    end

    dolarapi["DolarApi Venezuela<br/>GET https://ve.dolarapi.com/v1/dolares/oficial"]

    usuaria -->|"Interactúa"| app
    hosting -->|"Primera carga / actualización<br/>HTTPS + HSTS + CSP"| sw
    sw <-->|"Sirve assets offline"| app
    app <-->|"Transacciones ACID locales"| idb
    app -.->|"Solo bajo demanda (timeout <= 6 s)"| dolarapi
```

---

## 4. Nivel C4 — Componentes Clave (L3)

Dentro de `src/` el monolito modular se divide en capas con dirección de dependencias estricta (`ui -> application -> domain` e `infrastructure` implementando puertos de `application`):

```mermaid
flowchart TB
    subgraph ui["Capa de Presentación (src/ui/)"]
        screens["Pantallas: Inicio, Movimientos,<br/>Pendientes, Libreta"]
        sheets["Bottom Sheets: Anotar Rápido,<br/>Confirmar Fijo, Pagar Cuota, Abonar"]
        a11y["Design System CSS Tokens +<br/>Modo Discreto + Componentes WCAG 2.1 AA"]
    end

    subgraph app["Capa de Aplicación (src/application/)"]
        mov_svc["MovimientoService<br/>CRUD + reversión atómica RD-07"]
        cycle_svc["CicloResumenService<br/>Totales, topes, pendientes separados RD-03"]
        commit_svc["CompromisoService<br/>Fijos idempotentes, cuotas Cashea,<br/>abonos multimoneda RD-04/05/06"]
        rate_svc["TasaService<br/>Edición manual + validación/sync DolarApi"]
        backup_svc["RespaldoService<br/>Export/Import JSON (Reemplazar/Fusionar)<br/>+ CSV seguro + eventos .ics"]
    end

    subgraph domain["Capa de Dominio Pura (src/domain/)"]
        money["Aritmética Exacta (BigInt/enteros)<br/>Parseo es-VE (RD-09) y half-up (RD-02)"]
        cycles["Cálculo de Ciclos (RD-08)<br/>Mensual / Corte 1..28 / Quincenal"]
        validators["Esquemas Estrictos y Reglas<br/>(Tasas, RespaldoJSON, Cuotas, Deudas)"]
        models["Tipos y Enums Canónicos<br/>(Lenguaje Ubicuo Fase 2)"]
    end

    subgraph infra["Capa de Infraestructura (src/infrastructure/)"]
        db["DexieRepository (IndexedDB)<br/>Transacciones y migraciones versionadas"]
        rate_api["DolarApiClient (fetch + AbortController)<br/>Validación estricta de respuesta externa"]
        files["BrowserFileAdapter<br/>Descarga/lectura segura JSON, CSV, ICS"]
        logger["LocalStructuredLogger<br/>Logs JSON sin PII (Fase 8)"]
    end

    screens --> mov_svc & cycle_svc & commit_svc & rate_svc & backup_svc
    sheets --> mov_svc & commit_svc & rate_svc
    screens & sheets --> a11y

    mov_svc & cycle_svc & commit_svc & rate_svc & backup_svc --> money & cycles & validators & models
    mov_svc & cycle_svc & commit_svc & rate_svc & backup_svc --> db
    rate_svc --> rate_api
    backup_svc --> files
    rate_api & db & backup_svc --> logger
```

---

## 5. Estructura Propuesta de `src/`

```text
src/
├── domain/                 # Funciones puras (0 dependencias de DOM/React/Red)
│   ├── models.ts           # Tipos canónicos del glosario
│   ├── money.ts            # Aritmética exacta en enteros y parseo es-VE
│   ├── cycles.ts           # Cálculo de periodos mensuales, corte y quincenal
│   ├── installments.ts     # Generación exacta de cuotas tipo Cashea
│   ├── validation.ts       # Validadores estrictos de dominio y RespaldoJSON
│   └── csv.ts              # Serializador CSV con prevención de inyección
├── infrastructure/         # Adaptadores externos y almacenamiento
│   ├── db.ts               # Esquema Dexie, índices y migraciones
│   ├── dolarApiClient.ts   # Cliente DolarApi (timeout 6 s, validación)
│   ├── fileAdapter.ts      # Descarga/lectura local JSON, CSV, ICS
│   └── logger.ts           # Logging estructurado JSON sin PII
├── application/            # Casos de uso y transacciones atómicas
│   ├── movimientos.ts
│   ├── compromisos.ts
│   ├── tasas.ts
│   ├── resumen.ts
│   └── respaldos.ts
├── ui/                     # Componentes React, tokens CSS, navegación y pantallas
│   ├── styles/
│   ├── components/
│   └── screens/
├── main.tsx                # Punto de entrada y registro controlado del SW
└── sw-update.ts            # Aviso de nueva versión disponible
```

---

## 6. ADRs Relacionados

- [ADR-001: Stack tecnológico cliente y build](adr/001-stack-tecnologico.md)
- [ADR-002: Almacenamiento local IndexedDB y aritmética exacta en enteros](adr/002-almacenamiento-local-y-aritmetica.md)
- [ADR-003: Integración opcional con DolarApi Venezuela para tasa BCV](adr/003-integracion-tasa-bcv.md)
- [ADR-004: Empaquetado estático, despliegue seguro y CI/CD](adr/004-despliegue-estatico-y-cicd.md)
