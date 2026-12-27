# Glosario de Dominio (Lenguaje Ubicuo) — Mili (Mi Libretica)

> **Estado:** Borrador para aprobación de Gate 2 (Fase 2: Análisis de Requisitos)  
> **Versión:** 0.2.0  
> **Fecha:** 2026-12-27

Este documento establece el vocabulario único y las reglas de negocio inmutables que deben usar la documentación, el modelo de datos, el código fuente y las pruebas automatizadas de **Mili - Mi Libretica**.

---

## 1. Entidades y Términos de Negocio

| Término (UI / Negocio) | Identificador canónico | Definición exacta |
|---|---|---|
| **Movimiento** | `Movimiento` | Registro financiero real y ya ejecutado que altera los totales del ciclo. Puede ser de tipo `GASTO` o `INGRESO`. |
| **Gasto** | `GASTO` | Salida real de dinero del hogar (compra, pago de servicio, inicial, cuota pagada o abono a deuda que debo). |
| **Ingreso** | `INGRESO` | Entrada real de dinero al hogar (sueldo, bono, remesa, venta ocasional o cobro de dinero que me deben). |
| **Categoría** | `Categoria` | Agrupación temática de movimientos (`GASTO` o `INGRESO`), ej. *Mercado*, *Servicios*, *Transporte*, *Salud*, *Colegio*, *Hogar*, *Sueldo*, *Remesa*. Puede ser del sistema o personalizada por la usuaria; admite archivado lógico (nunca borrado físico si tiene movimientos asociados). |
| **Método de Pago** | `MetodoPago` | Etiqueta que identifica cómo se pagó o recibió un movimiento. No mantiene saldo de cuenta propio. Valores MVP: `PAGO_MOVIL`, `EFECTIVO_BS`, `EFECTIVO_USD`, `PUNTO_TARJETA`, `ZELLE_TRANSFERENCIA`, `BINANCE_USDT`, `COMPRA_CUOTAS`. |
| **Moneda** | `Moneda` | Divisa soportada en el MVP: `VES` (mostrada en UI como `Bs.`) o `USD` (mostrada como `USD` o `\$`). |
| **Moneda de Referencia** | `moneda_referencia` | Moneda principal en la que se consolidan resúmenes, presupuestos y métricas del ciclo. Por defecto `USD`; configurable a `VES`. |
| **Tipo de Tasa** | `TipoTasa` | Modalidad de tipo de cambio `VES por 1 USD` usada en un cálculo: `BCV` (tasa oficial de referencia) o `PERSONALIZADA` (tasa libre/comercio definida por la usuaria). |
| **Tasa Activa** | `TasaActiva` | Valor vigente para `BCV` y para `PERSONALIZADA`, almacenado localmente con `origen` (`MANUAL` o `API_EXTERNA`), `actualizada_en` (marca de tiempo ISO 8601) y `valor_ves_por_usd`. |
| **Historial de Tasas** | `RegistroHistorialTasa` | Registro cronológico de cada cambio aplicado a `BCV` o `PERSONALIZADA` (valor, tipo, origen, fecha/hora) para trazabilidad y consulta. |
| **Tasa Congelada** | `tasa_aplicada` | Valor exacto de `VES por 1 USD` guardado dentro de cada `Movimiento` (y cada `AbonoDeuda`) en el momento de su registro. Inmutable frente a cambios posteriores de la tasa activa. |
| **Ciclo de Presupuesto** | `CicloPresupuesto` | Periodo temporal en el que se agrupan movimientos, presupuestos y gastos fijos. Modalidades: `MENSUAL_CALENDARIO` (día 1 al último día del mes), `MENSUAL_CORTE` (del día de corte configurado `1..28` al día anterior del mes siguiente) o `QUINCENAL` (días `1–15` y `16–fin de mes`). |
| **Presupuesto del Ciclo** | `PresupuestoCiclo` | Monto objetivo máximo de gasto para un ciclo determinado, expresado en `moneda_referencia` (opcional; configurable como plantilla base reutilizable en ciclos futuros). |
| **Tope por Categoría** | `TopeCategoria` | Límite máximo de gasto asignado a una categoría `GASTO` dentro del ciclo, expresado en `moneda_referencia`. |
| **Gasto Fijo Recurrente** | `GastoFijoRecurrente` | Plantilla de gasto periódico habitual del hogar (ej. luz, internet, condominio, colegio) con concepto, categoría, día de vencimiento estimado (`1..31`), frecuencia (`MENSUAL` o `QUINCENAL`), monto estimado, moneda y método de pago sugerido. |
| **Instancia de Gasto Fijo** | `InstanciaGastoFijo` | Materialización de un `GastoFijoRecurrente` dentro de un `CicloPresupuesto` concreto. Nace en estado `POR_CONFIRMAR` y pasa a `PAGADO` (vinculándose a un `movimiento_id`) u `OMITIDO`. |
| **Compra en Cuotas** | `CompraEnCuotas` | Compra financiada (tipo Cashea o similar) compuesta por comercio/concepto, monto total, inicial, moneda de anclaje (`USD` por defecto), cantidad de cuotas pendientes, periodicidad en días (ej. `14` días), categoría y fecha de compra. |
| **Cuota** | `Cuota` | Cada fracción pendiente derivada de una `CompraEnCuotas`, con número ordinal (`1..N`), fecha de vencimiento, monto esperado en moneda de anclaje, estado (`PENDIENTE` o `PAGADA`) y `movimiento_id` al pagarse. |
| **Deuda / Fiado** | `DeudaFiado` | Cuenta bilateral fuera del flujo de caja hasta que se paga o cobra. Dirección: `DEBO` (fiado en bodega, préstamo recibido o saldo de deuda) o `ME_DEBEN` (préstamo otorgado). Guarda contraparte, concepto, moneda de anclaje (`USD` o `VES`), monto original, saldo pendiente, fecha objetivo opcional y estado (`PENDIENTE`, `PARCIAL`, `SALDADA`). |
| **Abono de Deuda** | `AbonoDeuda` | Pago parcial o total aplicado a una `DeudaFiado`. Guarda monto pagado, moneda pagada, `TipoTasa`, `tasa_aplicada` congelada, equivalente descontado en la moneda de anclaje de la deuda, fecha y `movimiento_id` generado. |
| **Respaldo JSON** | `RespaldoJSON` | Archivo portátil con `schema_version`, marca de tiempo de exportación, configuración, tasas, categorías, movimientos, presupuestos, gastos fijos, compras en cuotas, cuotas, deudas y abonos. |
| **Modo Discreto** | `modo_discreto` | Estado visual booleano de la interfaz que oculta o enmascara los montos monetarios (ej. `••••••`) para proteger la privacidad frente a terceros. |
| **Evento Recordatorio** | `EventoRecordatorio` | Archivo estándar de calendario (`.ics`) generado localmente en el dispositivo para que el calendario nativo del teléfono dispare la alarma del vencimiento de un gasto fijo, cuota o deuda. |
| **Configuración de la App** | `ConfiguracionApp` | Preferencias locales de la usuaria: `moneda_referencia`, `tipo_tasa_defecto`, `modalidad_ciclo`, `dia_corte`, `modo_discreto`, `ultima_exportacion_en`, `umbral_dias_respaldo` (por defecto `7`) y `aviso_vencimiento_dias` (por defecto `3`). |

---

## 2. Estados y Transiciones Permitidas

- **`InstanciaGastoFijo.estado`**:
  - `POR_CONFIRMAR` → `PAGADO` *(al confirmar monto/tasa real; crea `Movimiento` tipo `GASTO`)*
  - `POR_CONFIRMAR` → `OMITIDO` *(si ese ciclo no aplica; no crea `Movimiento`)*
  - `PAGADO` → `POR_CONFIRMAR` *(si se revierte/elimina el movimiento vinculado con confirmación explícita)*
  - `OMITIDO` → `POR_CONFIRMAR` *(si se reactiva antes de cerrar el ciclo)*
- **`Cuota.estado`**:
  - `PENDIENTE` → `PAGADA` *(al marcar como pagada; crea `Movimiento` tipo `GASTO`)*
  - `PAGADA` → `PENDIENTE` *(si se revierte/elimina el movimiento vinculado con confirmación explícita)*
- **`DeudaFiado.estado`**:
  - `PENDIENTE` (saldo pendiente = monto original) → `PARCIAL` (0 < saldo < original) → `SALDADA` (saldo = `0,00`)
  - `PENDIENTE` → `SALDADA` (pago total en un solo abono)
  - `SALDADA` o `PARCIAL` → `PARCIAL` o `PENDIENTE` *(si se revierte un abono con confirmación explícita)*

---

## 3. Reglas de Dominio Inmutables (RD)

- **RD-01 (Tasa histórica congelada):** Todo `Movimiento` guarda `monto_original`, `moneda_original`, `tipo_tasa`, `tasa_aplicada` (VES por 1 USD), `monto_ves` y `monto_usd`. Cambiar posteriormente `TasaActiva` **nunca** recalcula movimientos pasados.
- **RD-02 (Precisión y redondeo comercial):**
  - Los montos monetarios (`VES`, `USD`) se almacenan y calculan con **2 decimales exactos** usando redondeo aritmético *half-up* (mitad hacia arriba en valor absoluto) y aritmética exacta sin errores de coma flotante binaria.
  - Las tasas de cambio (`valor_ves_por_usd`) admiten hasta **4 decimales** positivos (rango válido en UI: `> 0` y `<= 1.000.000.000`).
  - Fórmula de conversión: `monto_ves = redondear2(monto_usd × tasa_aplicada)` y `monto_usd = redondear2(monto_ves / tasa_aplicada)`.
- **RD-03 (Cero doble conteo):** El disponible, los gastos totales y los topes por categoría de un ciclo **solo** suman registros `Movimiento` reales (pagados/ejecutados). Las `InstanciaGastoFijo` en `POR_CONFIRMAR`, las `Cuota` en `PENDIENTE` y las `DeudaFiado` sin abonar se muestran por separado en **"Compromisos pendientes"** y nunca se restan dos veces.
- **RD-04 (Compras en cuotas tipo Cashea):**
  - Se exige `monto_inicial >= 0` y `monto_inicial < monto_total`, y `cantidad_cuotas >= 1` (máx. `24`).
  - Si `monto_inicial > 0`, se crea inmediatamente un `Movimiento` tipo `GASTO` por la inicial (método `COMPRA_CUOTAS`).
  - El saldo restante (`monto_total - monto_inicial`) se reparte entre `cantidad_cuotas` en la moneda de anclaje (`USD` por defecto); cualquier residuo de centavo (`0,01`) se ajusta en la **última cuota** para que la suma exacta de `inicial + cuotas == monto_total`.
  - Las fechas de vencimiento avanzan en múltiplos de `frecuencia_dias` (ej. `14`, `28`, `42` días) desde la fecha de compra.
- **RD-05 (Gastos fijos con monto variable):** Al abrir o consultar un ciclo, la app genera de forma idempotente (sin duplicar) las `InstanciaGastoFijo` correspondientes en estado `POR_CONFIRMAR`. Si el día de vencimiento excede los días del mes (ej. día `31` en febrero), se ajusta al último día de ese mes (`28` o `29`).
- **RD-06 (Abonos parciales en deudas y fiado):**
  - Un `AbonoDeuda` puede registrarse en `VES` o en `USD` independientemente de la moneda de anclaje de la `DeudaFiado`.
  - El equivalente descontado se calcula con la tasa elegida y congelada del día del abono.
  - Por defecto se rechazan abonos que excedan el `saldo_pendiente` en más de `0,01` (si la diferencia es `<= 0,01` por redondeo de cambio en `Bs.`, se ajusta automáticamente para dejar la deuda en `0,00` y estado `SALDADA`).
  - Un abono a una deuda `DEBO` crea un `Movimiento` tipo `GASTO`; un abono a `ME_DEBEN` crea un `Movimiento` tipo `INGRESO`.
- **RD-07 (Integridad referencial al editar o eliminar):** Un `Movimiento` originado por una `Cuota`, `InstanciaGastoFijo` o `AbonoDeuda` muestra su origen. Si la usuaria intenta eliminarlo, la app advierte que esto revertirá el pago (la cuota vuelve a `PENDIENTE`, el fijo vuelve a `POR_CONFIRMAR` o el saldo de la deuda aumenta por el valor de ese abono). Si edita su monto o fecha, el cambio se sincroniza de manera coherente o se guía a revertir y volver a registrar en el caso de abonos multimoneda.
- **RD-08 (Cálculo de ciclos de presupuesto):**
  - `MENSUAL_CALENDARIO`: `[YYYY-MM-01, último día de YYYY-MM]`.
  - `MENSUAL_CORTE` con `dia_corte` (`1..28`): `[YYYY-MM-dia_corte, día anterior de mes_siguiente-dia_corte]`. Restringir `dia_corte` a `1..28` evita ambigüedades en febrero.
  - `QUINCENAL`: primera quincena `[YYYY-MM-01, YYYY-MM-15]`, segunda quincena `[YYYY-MM-16, último día de YYYY-MM]`.
- **RD-09 (Parseo de montos en teclado móvil `es-VE`):**
  - Si la entrada contiene coma y punto (ej. `1.234,56` o `1,234.56`), el último separador se interpreta como decimal y el anterior como miles.
  - Si contiene un solo separador seguido de `1` o `2` dígitos al final (ej. `45,5` o `45.50`), se interpreta como decimal.
  - Se rechazan entradas vacías, negativas, iguales a `0`, con letras o no finitas.
- **RD-10 (Exportación CSV segura):** Todo campo de texto libre (`nota`, `categoria`, `contraparte`, `concepto`) que comience por `=`, `+`, `-`, `@`, `\t` o `\r` se neutraliza prefijando un apóstrofe (`'`) para prevenir *CSV Formula Injection* al abrirlo en Excel o Sheets.
