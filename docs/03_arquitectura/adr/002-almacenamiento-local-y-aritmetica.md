# ADR-002: Almacenamiento Local (`IndexedDB` + `Dexie`) y Aritmética Exacta en Enteros

- **Estado:** Propuesto (pendiente de aprobación en Gate 3)
- **Fecha:** 2026-12-27
- **Contexto relacionado:** `RD-01`, `RD-02`, `RD-07`, `NFR-01`, `NFR-04` (`p95 <= 100 ms`), `NFR-17` (`10.000` movimientos en `<= 10 MB`), `NFR-19` (`RPO = 0` local), `NFR-21` (migraciones).

## Contexto

**Mili - Mi Libretica** opera 100% en el cliente con operaciones multimoneda exactas (`Bs.`/`USD`), transacciones que modifican varias entidades a la vez (cuotas, abonos, fijos y reversión de movimientos) y necesidad de migraciones limpias durante al menos 5 años de uso.

## Opciones Evaluadas — Almacenamiento

| Opción | Ventajas | Desventajas / Trade-offs |
|---|---|---|
| **A. `IndexedDB` vía `Dexie v4`** | Asíncrono (no bloquea UI), alta cuota, transacciones ACID multi-tabla, índices compuestos rápidos, API clara para migraciones versionadas (`db.version(N)`), ~16 KB gzip. | Añade una dependencia externa pequeña (muy mantenida). |
| **B. `IndexedDB` nativo (sin wrapper)** | `0 KB` de dependencia, mismas capacidades ACID/cuota. | API basada en eventos muy verbosa y propensa a errores en transacciones y migraciones versionadas. |
| **C. `localStorage`** | API trivial y `0 KB`. | Síncrono (bloquea el hilo principal → viola `INP`/`NFR-04`), límite típico de ~5 MB (insuficiente para 5 años + índices), sin índices ni transacciones atómicas. |
| **D. `SQLite WASM` / `OPFS`** | SQL completo y consultas complejas. | Añade ~300–600 KB comprimidos (viola `NFR-01 <= 250 KB`), mayor latencia de arranque en gama baja y restricciones históricas en Safari/iOS. |

## Opciones Evaluadas — Aritmética Monetaria

| Opción | Ventajas | Desventajas |
|---|---|---|
| **A. Enteros escalados (`centavos × 100`, `tasas × 10.000`) + `BigInt` en productos intermedios** | `0 KB` de dependencia, **0** errores de coma flotante binaria, serialización JSON limpia, redondeo *half-up* determinista. | Requiere disciplina al no operar floats directamente fuera de `src/domain/money.ts`. |
| **B. `number` flotante estándar JS** | Simple. | Bugs clásicos (`0.1 + 0.2 = 0.30000000000000004`) → viola `KPI-04` y `RD-02`. |
| **C. Librería decimal (`decimal.js` / `big.js`)** | API cómoda de decimales arbitrarios. | Dependencia adicional innecesaria para solo 2 y 4 decimales fijos. |

## Decisión Tomada

1. **Almacenamiento:** **Opción A — `IndexedDB` vía `Dexie v4`**, aislando todo acceso dentro de `src/infrastructure/db.ts` y solicitando `navigator.storage?.persist?.()` cuando esté disponible (`NFR-18`).
2. **Aritmética:** **Opción A — Enteros escalados (`*_centavos` y `*_escala4`) + `BigInt` para multiplicaciones/divisiones con redondeo *half-up*** en `src/domain/money.ts`.

## Consecuencias / Trade-offs

- **Positivas:** transacciones atómicas confiables para `RD-07` y restauración JSON, excelente velocidad en `5.000`–`10.000` movimientos, cero errores de redondeo y cumplimiento estricto de `NFR-01` y `NFR-17`.
- **Negativas / Riesgos:** el almacenamiento en navegador sigue sujeto a políticas de evicción del SO (especialmente Safari si no se instala en inicio); mitigado mediante recordatorios periódicos de respaldo JSON (`R-01`, `US-18`). En pruebas unitarias e integración se usará `fake-indexeddb`.
