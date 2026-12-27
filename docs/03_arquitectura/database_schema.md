# Modelo de Datos (IndexedDB) — Mili (Mi Libretica)

> **Estado:** Borrador para aprobación de Gate 3 (Fase 3: UX/UI y Arquitectura)  
> **Versión:** 0.3.0  
> **Fecha:** 2026-12-27  
> **Motor seleccionado:** `IndexedDB` vía `Dexie v4` (ver [ADR-002](adr/002-almacenamiento-local-y-aritmetica.md))  
> **Versión de esquema de BD (`db_version`):** `1` · **Versión de respaldo (`schema_version`):** `1.0.0`

---

## 1. Convenciones de Tipos

- **Identificadores (`id`):** `UUID v4` generado localmente (`crypto.randomUUID()`), permitiendo fusión idempotente sin colisiones al importar respaldos (`US-17`).
- **Montos monetarios (`*_centavos`):** enteros seguros (`integer`, escala `× 100`), evitando errores binarios de punto flotante (`RD-02`). Ej.: `25,50 USD` → `2550`.
- **Tasas de cambio (`*_escala4`):** enteros positivos (`integer`, escala `× 10.000`). Ej.: `52,4500 Bs./USD` → `524500`.
- **Fechas de negocio:** cadena ISO local `YYYY-MM-DD` (sin ambigüedad de zona horaria al agrupar ciclos o vencimientos en VET `America/Caracas`).
- **Marcas de tiempo de auditoría:** ISO 8601 UTC (`YYYY-MM-DDTHH:mm:ss.sssZ`).

---

## 2. Diagrama Entidad-Relación (ERD en Mermaid)

```mermaid
erDiagram
    CONFIGURACION_APP {
        string id PK "Siempre 'default'"
        string moneda_referencia "VES | USD"
        string tipo_tasa_defecto "BCV | PERSONALIZADA"
        string modalidad_ciclo "MENSUAL_CALENDARIO | MENSUAL_CORTE | QUINCENAL"
        int dia_corte "1..28"
        boolean modo_discreto
        int umbral_dias_respaldo "default 7"
        int aviso_vencimiento_dias "default 3"
        string ultima_exportacion_en "nullable ISO"
        string actualizada_en
    }

    TASAS_ACTIVAS {
        string tipo PK "BCV | PERSONALIZADA"
        int valor_escala4 "VES/USD * 10000"
        string origen "MANUAL | API_EXTERNA"
        string fuente_fecha "nullable ISO"
        string actualizada_en
    }

    HISTORIAL_TASAS {
        string id PK "UUID"
        string tipo "BCV | PERSONALIZADA"
        int valor_escala4
        string origen "MANUAL | API_EXTERNA"
        string registrada_en "index"
    }

    CATEGORIAS {
        string id PK "UUID o slug semilla"
        string nombre "único case-insensitive"
        string tipo "GASTO | INGRESO"
        boolean es_sistema
        boolean archivada
        int orden
    }

    PRESUPUESTOS_CICLO {
        string id PK "UUID"
        string ciclo_clave "único: ej. 2026-12-Q2"
        int presupuesto_global_centavos "nullable"
        string moneda_referencia "VES | USD"
        string actualizado_en
    }

    TOPES_CATEGORIA {
        string id PK "UUID"
        string ciclo_clave "index"
        string categoria_id FK "index"
        int tope_centavos
        string moneda_referencia "VES | USD"
    }

    MOVIMIENTOS {
        string id PK "UUID"
        string tipo "GASTO | INGRESO"
        string fecha "YYYY-MM-DD (index)"
        string categoria_id FK "index"
        string metodo_pago "enum MetodoPago"
        int monto_original_centavos
        string moneda_original "VES | USD"
        string tipo_tasa "BCV | PERSONALIZADA"
        int tasa_aplicada_escala4 "inmutable RD-01"
        int monto_ves_centavos "congelado"
        int monto_usd_centavos "congelado"
        string nota "máx 240 chars"
        string origen_tipo "MANUAL | GASTO_FIJO | CUOTA | ABONO_DEUDA | INICIAL_CUOTA"
        string origen_id "nullable FK lógica"
        string creado_en
        string actualizado_en
    }

    GASTOS_FIJOS {
        string id PK "UUID"
        string concepto
        string categoria_id FK
        int dia_vencimiento "1..31"
        string frecuencia "MENSUAL | QUINCENAL"
        int monto_estimado_centavos
        string moneda_estimada "VES | USD"
        string metodo_pago_sugerido
        boolean activo
        string creado_en
    }

    INSTANCIAS_GASTOS_FIJOS {
        string id PK "UUID"
        string gasto_fijo_id FK "index"
        string ciclo_clave "index único compuesto"
        string fecha_vencimiento "YYYY-MM-DD (index)"
        string estado "POR_CONFIRMAR | PAGADO | OMITIDO"
        string movimiento_id FK "nullable"
    }

    COMPRAS_CUOTAS {
        string id PK "UUID"
        string concepto
        string categoria_id FK
        string fecha_compra "YYYY-MM-DD"
        string moneda_anclaje "USD | VES"
        int monto_total_centavos
        int monto_inicial_centavos
        int cantidad_cuotas "1..24"
        int frecuencia_dias "default 14"
        string movimiento_inicial_id FK "nullable"
        string creado_en
    }

    CUOTAS {
        string id PK "UUID"
        string compra_cuotas_id FK "index"
        int numero "1..N"
        string fecha_vencimiento "YYYY-MM-DD (index)"
        int monto_centavos
        string moneda_anclaje "USD | VES"
        string estado "PENDIENTE | PAGADA"
        string movimiento_id FK "nullable"
    }

    DEUDAS_FIADO {
        string id PK "UUID"
        string direccion "DEBO | ME_DEBEN"
        string contraparte
        string concepto
        string moneda_anclaje "USD | VES"
        int monto_original_centavos
        int saldo_pendiente_centavos
        string fecha_objetivo "nullable YYYY-MM-DD (index)"
        string estado "PENDIENTE | PARCIAL | SALDADA"
        string creado_en
    }

    ABONOS_DEUDA {
        string id PK "UUID"
        string deuda_id FK "index"
        string fecha "YYYY-MM-DD"
        int monto_pagado_centavos
        string moneda_pagada "VES | USD"
        string tipo_tasa "BCV | PERSONALIZADA"
        int tasa_aplicada_escala4
        int equivalente_anclaje_centavos
        string movimiento_id FK
        string creado_en
    }

    CATEGORIAS ||--o{ MOVIMIENTOS : "clasifica"
    CATEGORIAS ||--o{ TOPES_CATEGORIA : "tiene tope"
    CATEGORIAS ||--o{ GASTOS_FIJOS : "agrupa"
    CATEGORIAS ||--o{ COMPRAS_CUOTAS : "agrupa"
    GASTOS_FIJOS ||--o{ INSTANCIAS_GASTOS_FIJOS : "genera por ciclo"
    COMPRAS_CUOTAS ||--|{ CUOTAS : "divide en"
    DEUDAS_FIADO ||--o{ ABONOS_DEUDA : "recibe"
    MOVIMIENTOS |o--o| INSTANCIAS_GASTOS_FIJOS : "paga"
    MOVIMIENTOS |o--o| CUOTAS : "paga"
    MOVIMIENTOS |o--o| ABONOS_DEUDA : "materializa"
    MOVIMIENTOS |o--o| COMPRAS_CUOTAS : "inicial"
```

---

## 3. Índices Críticos de Rendimiento (`Dexie`)

Diseñados específicamente para cumplir `NFR-04` (`p95 <= 100 ms` con `5.000` registros) y `NFR-17` (`10.000` registros):

| Object Store | Esquema de claves e índices Dexie | Consulta optimizada |
|---|---|---|
| `configuracion_app` | `id` | Lectura instantánea de preferencias al abrir. |
| `tasas_activas` | `tipo` | Lectura O(1) de `BCV` y `PERSONALIZADA`. |
| `historial_tasas` | `id, registrada_en, [tipo+registrada_en]` | Listado cronológico inverso y último valor. |
| `categorias` | `id, tipo, archivada, orden` | Selector rápido de categorías activas en `+ Anotar`. |
| `presupuestos_ciclo` | `id, &ciclo_clave` | Búsqueda exacta por ciclo (único). |
| `topes_categoria` | `id, &[ciclo_clave+categoria_id], ciclo_clave` | Evita duplicar tope para misma categoría y ciclo. |
| `movimientos` | `id, fecha, [fecha+tipo], categoria_id, metodo_pago, [origen_tipo+origen_id]` | Filtrado por rango de fechas del ciclo (`between(inicio, fin)`), filtros combinados y reversión rápida desde entidad vinculada. |
| `gastos_fijos` | `id, activo` | Generación idempotente de instancias al abrir un ciclo. |
| `instancias_gastos_fijos` | `id, &[gasto_fijo_id+fecha_vencimiento], ciclo_clave, [estado+fecha_vencimiento], movimiento_id` | Unicidad por fijo+fecha (`RD-05`, soporta `QUINCENAL` en ciclo mensual) y consulta de alertas de vencimiento. |
| `compras_cuotas` | `id, fecha_compra` | Listado cronológico de compras financiadas. |
| `cuotas` | `id, compra_cuotas_id, [estado+fecha_vencimiento], movimiento_id` | Alertas de vencimientos próximos/vencidos (`US-14`). |
| `deudas_fiado` | `id, estado, direccion, fecha_objetivo` | Filtrado entre *Lo que debo* / *Lo que me deben* y pendientes. |
| `abonos_deuda` | `id, deuda_id, movimiento_id` | Historial por deuda y reversión exacta (`RD-07`). |

---

## 4. Integridad Transaccional y Estimación de Capacidad

- **Atomicidad:** toda operación que afecta varias tiendas se ejecuta dentro de `db.transaction('rw', [...], async () => { ... })`. Ejemplos:
  - Registrar compra en cuotas (`compras_cuotas` + `cuotas` + opcional `movimientos`).
  - Confirmar gasto fijo (`movimientos` + `instancias_gastos_fijos`).
  - Registrar abono (`movimientos` + `abonos_deuda` + `deudas_fiado`).
  - Eliminar movimiento vinculado (`movimientos` + reversión en tabla de origen).
  - Restaurar respaldo JSON (*Reemplazar* o *Fusionar* en una sola transacción todo-o-nada).
- **Nota de privacidad/portabilidad:** `crypto.randomUUID()` se invoca en el cliente; si un entorno de pruebas antiguo no lo expone, se usa `crypto.getRandomValues` (CSPRNG) — nunca `Math.random()`.
- **Capacidad para 5 años (`NFR-17`):**
  - `10.000` movimientos × ~380 bytes JSON ≈ **3,8 MB**
  - `1.000` historial tasas + `200` deudas/cuotas + `50` fijos/instancias ≈ **0,4 MB**
  - Overhead de índices IndexedDB (~1,5×–2×) ≈ **6,5–8,4 MB total**, cumpliendo cómodamente el límite de `<= 10 MB`.

---

## 5. Estrategia de Migraciones Versionadas

1. **En el dispositivo (`IndexedDB / Dexie`):**
   - Cada evolución de esquema incrementa `db.version(N+1)` con bloque `.upgrade(tx => ...)` idempotente y probado contra fixtures de versiones previas (`tests/integration/`).
   - Se aplica el patrón **Expandir y Contraer** (*Expand & Contract*): las nuevas columnas son opcionales o reciben valor por defecto antes de eliminar campos obsoletos en una versión mayor posterior.
2. **En archivos portables (`RespaldoJSON`):**
   - Campo obligatorio `schema_version` (`SemVer`, actualmente `"1.0.0"`).
   - El módulo `migrateBackup(json)` encadena migradores puros (`1.x -> 2.x`) y **rechaza** cualquier versión `MAJOR` futura desconocida antes de iniciar la transacción de escritura (`NFR-21`).
   - Prohibido eliminar o truncar datos existentes si la validación o migración falla.
