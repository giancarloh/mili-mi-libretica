# Flujos de Usuario (UX/UI) y Accesibilidad — Mili (Mi Libretica)

> **Estado:** Borrador para aprobación de Gate 3 (Fase 3: UX/UI y Arquitectura)  
> **Versión:** 0.3.0  
> **Fecha:** 2026-12-27  
> **Referencias:** [functional_requirements.md](../02_requisitos/functional_requirements.md) · [non_functional_requirements.md](../02_requisitos/non_functional_requirements.md)

---

## 1. Arquitectura de Información y Navegación (Mobile-First)

Navegación inferior fija (*bottom bar*) de 4 secciones + botón principal flotante/central **"+ Anotar"** (`>= 48×48 px`), optimizada para uso con una sola mano en pantallas de `320 px` a `430 px`:

| Destino | Icono / Etiqueta | Responsabilidad |
|---|---|---|
| **Inicio** | Casa / `Inicio` | Resumen del ciclo actual (Ingresos, Gastado, Disponible, Pendientes aparte), barra de tasas activas (`BCV` / `Personalizada`), botón **Modo Discreto**, alerta de vencimientos próximos/vencidos, aviso de respaldo y progreso de topes por categoría. |
| **Movimientos** | Lista / `Movimientos` | Historial del ciclo con selector de periodo (`< Ciclo >`), búsqueda, filtros por categoría/método/tipo/moneda y edición/eliminación con confirmación. |
| **+ Anotar** *(Botón central destacado)* | `+` / `Anotar` | Hoja inferior (*bottom sheet*) de registro rápido de `GASTO` o `INGRESO` (objetivo KPI-01: `<= 10 s`, `<= 5` toques). |
| **Pendientes** | Calendario / `Pendientes` | 3 sub-pestañas claras: **Fijos** (`POR_CONFIRMAR` / `PAGADO`), **Cuotas** (Cashea y similares) y **Deudas** (*Lo que debo* / *Lo que me deben*, abonos parciales y botón `.ics`). |
| **Libreta** | Ajustes / `Libreta` | Configuración de tasas (manual + botón *"Actualizar tasa"* + historial), moneda de referencia, ciclo (mensual/corte/quincenal), presupuestos y topes, categorías, respaldos JSON/CSV y guía de instalación PWA. |

---

## 2. Bocetos de Referencia Mobile-First (Texto)

### 2.1 Pantalla Inicio (`390×844`)
```text
┌────────────────────────────────────┐
│ Mili · Mi Libretica     [Ojo] [≡]  │  <- Modo discreto (US-16)
│ BCV: 52,45 | Pers: 60,00  [Sync ↻] │  <- Acceso rápido tasas (US-01/02)
├────────────────────────────────────┤
│ [!] 1 vencido · 1 próximo   [Ver]  │  <- Banner vencimientos (US-14)
│ [☁] Llevas 8 días sin respaldo [↓] │  <- Aviso respaldo (US-18, si aplica)
├────────────────────────────────────┤
│ <   Quincena: 16–31 dic 2026    >  │  <- Selector ciclo (US-07)
│ ┌────────────────────────────────┐ │
│ │ Disponible del ciclo     (USD) │ │
│ │ $180,00   (≈ Bs. 9.441,00)     │ │
│ │ Ingresos: $300  | Gastos: $120 │ │
│ │ Pendiente en ciclo: $40,00     │ │  <- Bloque separado (RD-03)
│ └────────────────────────────────┘ │
│ Topes del ciclo                    │
│ Mercado   $165 / $200  [Cerca 83%] │  <- Estado con texto + barra (US-08)
│ Servicios  $40 /  $60  [Al día]    │
│                                    │
│ Por método de pago (resumen)       │
│ Pago Móvil $90 · Efectivo $ $30    │
├────────────────────────────────────┤
│ [Inicio] [Movim.] (+) [Pend.] [Lib]│
└────────────────────────────────────┘
```

### 2.2 Hoja de Registro Rápido (`+ Anotar`)
```text
┌────────────────────────────────────┐
│ ──  Anotar movimiento         [✕]  │
│  [  GASTO  ]  [ INGRESO ]          │
│                                    │
│  Monto: [ 1.250,00      ] [Bs.|USD]│  <- inputMode="decimal" (RD-09)
│  Tasa:  (•) BCV 52,45  ( ) Pers.   │  <- Equivalente en vivo: ≈ $23,83
│                                    │
│  Categoría: [Mercado] [Servicios]  │  <- Chips grandes >=44px
│             [Transp.] [Salud] [+]  │
│  Método:    [Pago Móvil ▾]         │
│  Fecha:     [27/12/2026]           │
│  Nota (opc):[_________________]    │
│                                    │
│  [        Guardar gasto         ]  │
└────────────────────────────────────┘
```

---

## 3. Dirección Visual (Estética "Libretica Moderna")

- **Paleta clara de alto contraste (WCAG 2.1 AA):**
  - Fondo papel cálido (`#FAF7F2`) y tarjetas marfil (`#FFFFFF`) con bordes sutiles tipo rayado fino (`#E5DDD0`).
  - Tinta principal carbón suave (`#1F2933`) — contraste `> 13:1` sobre papel.
  - Acento primario verde salvia/bosque (`#1B5E4B`) — transmite calma, hogar y control; contraste `> 7:1` con texto blanco.
  - Acento secundario terracota cálido (`#B5442B`) para alertas/vencidos/excedidos (`> 5:1`).
  - Ámbar oscuro (`#8A5A00`) sobre fondo crema (`#FFF4DB`) para *"Cerca del límite"* (`> 5:1`).
- **Tipografía:** fuente de sistema sans-serif legible y rápida (`0 KB` de descarga para proteger `NFR-01` y `NFR-02`) con `font-variant-numeric: tabular-nums` en todos los montos y tasas para alineación limpia tipo columna de libreta.
- **Tamaños y espaciado:** texto base `16 px` (`1rem`), montos principales `28–32 px` en negrita, separación cómoda entre filas (`>= 8 px`) y botones principales de `48 px` de altura.

---

## 4. Diagramas de Flujo de Usuario (Mermaid)

Cada flujo principal cubre explícitamente los **4 estados exigidos por el Playbook**: **Normal**, **Vacío (*empty state*)**, **Carga (*loading*)** y **Error**.

### 4.1 Flujo de Arranque, Carga Local y Estado Vacío
```mermaid
flowchart TD
    A["Abrir Mili (PWA)"] --> B["Estado LOADING: Lectura local de configuración, tasas y ciclo"]
    B -->|Error de almacenamiento| E["Estado ERROR: Aviso claro + botón 'Reintentar' o 'Restaurar JSON'"]
    B -->|OK| C{"¿Hay datos registrados?"}
    C -->|No - Primera visita| D["Estado EMPTY: Bienvenida amable + guía breve (fijar tasa BCV y anotar 1er gasto)"]
    D --> D1["Acción: 'Configurar tasa' o 'Anotar primer gasto'"]
    C -->|Sí| F["Estado NORMAL: Inicio con resumen, tasas, alertas y topes"]
    F --> G{"¿Hay nueva versión SW?"}
    G -->|Sí| H["Banner no intrusivo: 'Actualizar ahora' (espera confirmación)"]
    G -->|No| F
```

### 4.2 Flujo de Registro Rápido de Gasto / Ingreso (`US-04`)
```mermaid
flowchart TD
    A["Pulsar '+ Anotar'"] --> B{"¿Categorías y tasa activa existen?"}
    B -->|Falta tasa para moneda cruzada| E1["Estado ERROR/AVISO: Pedir tasa BCV/Pers. sin perder datos del formulario"]
    E1 --> E2["Guardar tasa inline"] --> C
    B -->|OK| C["Formulario normal: tipo, monto, moneda, tasa, categoría, método"]
    C --> D["Cálculo en vivo del equivalente (tasa congelada)"]
    D --> F["Pulsar 'Guardar'"]
    F --> G{"¿Validación OK (RD-09, > 0)?"}
    G -->|No| E3["Estado ERROR inline bajo campo inválido (sin cerrar hoja)"]
    E3 --> C
    G -->|Sí| H["Estado LOADING breve: Transacción atómica local (p95 <= 100 ms)"]
    H -->|Fallo escritura| E4["Estado ERROR: No limpiar formulario + permitir reintentar"]
    H -->|OK| I["Cerrar hoja + Toast 'Gasto anotado' + Actualizar Inicio/Movimientos"]
```

### 4.3 Flujo de Actualización Opcional de Tasa BCV (`US-01` / `US-02`)
```mermaid
flowchart TD
    A["Pulsar 'Actualizar tasa'"] --> B{"¿navigator.onLine?"}
    B -->|Offline| E1["Estado ERROR/OFFLINE: Mantener tasa actual + foco en campo manual"]
    B -->|Con red| C["Estado LOADING: GET ve.dolarapi.com/v1/dolares/oficial (timeout <= 6 s)"]
    C -->|Timeout / CORS / HTTP error / JSON inválido| E2["Estado ERROR: Explicar fallo + conservar última tasa + edición manual"]
    C -->|200 OK y número > 0| D{"¿Variación > 20% frente a actual?"}
    D -->|Sí| W["Advertencia visible: variación brusca, exige confirmación explícita"]
    D -->|No| S["Previsualizar nueva tasa + fecha/hora reportada"]
    W --> K{"¿Usuaria pulsa 'Aplicar'?"}
    S --> K
    K -->|Cancelar| M["Conservar tasa previa"]
    K -->|Aplicar| OK["Guardar TasaActiva (API_EXTERNA) + RegistroHistorialTasa"]
```

### 4.4 Flujo de Compromisos: Fijos, Cuotas Cashea y Deudas (`US-10`–`US-13`)
```mermaid
flowchart TD
    A["Abrir 'Pendientes'"] --> B["Estado LOADING: Generar instancias de fijos (idempotente) y leer cuotas/deudas"]
    B -->|Sin registros en sub-pestaña| C["Estado EMPTY: Explicación breve + CTA '+ Crear fijo / cuota / deuda'"]
    B -->|Con registros| D["Estado NORMAL: Listado separado por estado (Vencido / Próximo / Al día)"]
    D --> E1["Fijo POR_CONFIRMAR -> 'Confirmar y pagar' (ajustar monto/tasa real)"]
    D --> E2["Cuota PENDIENTE -> 'Marcar pagada' (Bs. o USD con tasa del día)"]
    D --> E3["Deuda PENDIENTE/PARCIAL -> 'Registrar abono' (parcial o total)"]
    D --> E4["Con fecha -> 'Agregar al calendario (.ics)'"]
    E1 & E2 & E3 --> F{"¿Validación OK (RD-04/05/06)?"}
    F -->|Sobrepago > 0,01 o monto <= 0| ERR["Estado ERROR inline con monto máximo permitido"]
    F -->|OK| TX["Transacción atómica: crear Movimiento + actualizar estado/saldo vinculado"]
    TX --> OK["Actualizar resumen y totales del ciclo"]
```

### 4.5 Flujo de Respaldo y Restauración JSON (`US-17` / `US-18`)
```mermaid
flowchart TD
    A["Libreta -> Respaldos"] --> B["Exportar JSON"]
    B --> B1["Construir RespaldoJSON con schema_version + descarga local + actualizar ultima_exportacion_en"]
    A --> C["Exportar CSV"]
    C --> C1["Aplicar neutralización RD-10 + descarga local"]
    A --> D["Importar JSON"]
    D --> E["Estado LOADING: Parsear y validar esquema completo en memoria"]
    E -->|JSON corrupto / esquema inválido / versión futura| ERR["Estado ERROR: Rechazar sin tocar datos locales + detalle claro"]
    E -->|Válido| F["Previsualizar conteo (movimientos, fijos, cuotas, deudas, fecha)"]
    F --> G{"Elegir modo"}
    G -->|Reemplazar todo| H["Confirmación explícita + sugerencia de respaldo previo -> Transacción replace"]
    G -->|Fusionar sin duplicar| I["Unir por ID respetando integridad referencial -> Resumen agregados/omitidos"]
```

---

## 5. Requisitos de Accesibilidad (WCAG 2.1 AA)

1. **Contraste y color:** `>= 4,5:1` en texto normal y etiquetas; `>= 3,0:1` en texto grande, bordes activos y gráficos de progreso. Los estados (*Cerca del límite*, *Excedido*, *Vencido*, *Pagado*) usan **texto + ícono + color**, nunca solo color.
2. **Objetivos táctiles y espaciado:** todos los botones, chips de categoría, pestañas e íconos accionables miden mínimo **`44×44 px`**.
3. **Semántica y lectores de pantalla:**
   - Landmarks `<header>`, `<main>`, `<nav aria-label="Navegación principal">`.
   - Etiquetas explícitas (`<label htmlFor>`) en todos los campos y asociación `aria-describedby` para mensajes de error.
   - Regiones `aria-live="polite"` para confirmaciones (*"Gasto anotado"*) y `aria-live="assertive"` para errores de validación/red.
   - Con `modo_discreto` activo: texto visual `••••••` con `aria-hidden="true"` y etiqueta accesible `sr-only` `"Monto oculto"`.
4. **Teclado y foco:** orden lógico de tabulación, indicador visible `:focus-visible`, *focus trap* dentro de modales/*bottom sheets* y cierre con tecla `Escape`, devolviendo el foco al disparador.
5. **Movimiento reducido y zoom:** respetar `@media (prefers-reduced-motion: reduce)` y permitir escalado de texto del navegador hasta `200%` sin cortar contenido ni provocar scroll horizontal en `320 px`.
