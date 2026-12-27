# Requisitos Funcionales — Mili (Mi Libretica)

> **Estado:** Borrador para aprobación de Gate 2 (Fase 2: Análisis de Requisitos)  
> **Versión:** 0.2.0  
> **Fecha:** 2026-12-27  
> **Referencias:** [domain_glossary.md](domain_glossary.md) · [mvp_scope.md](../01_planificacion/mvp_scope.md)

---

## 1. Priorización General (MoSCoW)

| Prioridad | Alcance incluido |
|---|---|
| **Must have (M)** | Registro de gastos e ingresos multimoneda con tasa congelada, categorías y 7 métodos de pago, tasas `BCV` y `PERSONALIZADA` manuales + botón opcional de actualización CORS, ciclo configurable (mensual/quincenal), resumen y presupuesto global + topes por categoría, gastos fijos `POR_CONFIRMAR`, compras en cuotas tipo Cashea, deudas/fiado bilateral con abonos parciales, alertas in-app, modo discreto, respaldo/restauración JSON versionado, exportación CSV segura, PWA offline-first instalable (`es-VE`). |
| **Should have (S)** | Descarga de recordatorio `.ics` al calendario nativo, indicador de antigüedad de respaldo, historial consultable de tasas, búsqueda/filtros avanzados de movimientos, gestión completa de categorías personalizadas (crear/renombrar/archivar), desglose por método de pago. |
| **Could have (C)** | Sugerencias de categoría según texto escrito, plantilla editable de categorías iniciales, vista rápida comparativa respecto al ciclo anterior. *(No bloquean el MVP.)* |
| **Won't have (W)** *(fuera del MVP)* | Lista de compras inteligente, fotos de factura/OCR, cuentas/login/backend propio, sincronización en nube, saldos por billetera/conversiones, `EUR`/`COP`, PIN local, *push* en segundo plano, scraping/proxy propio de BCV, integración bancaria, etiqueta separada de Biopago. |

---

## 2. Épicas e Historias de Usuario (con Criterios Gherkin)

---

### ÉPICA EP-01: Gestión Multimoneda y Tasas de Cambio

#### US-01 — Configurar tasas activas manualmente (offline) `[Must have]`
> **Como** ama de casa venezolana,  
> **quiero** editar y guardar manualmente la tasa `BCV` y una tasa `PERSONALIZADA` sin conexión a internet,  
> **para** anotar mis gastos con la tasa real del día incluso cuando no tenga señal ni datos.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — actualización manual offline):**
  - **DADO** que el dispositivo está sin conexión a internet y la tasa `BCV` activa es `50,0000` Bs./USD,
  - **CUANDO** abro la sección de Tasas, ingreso `52,45` en `BCV` y pulso *"Guardar tasa"*,
  - **ENTONCES** la tasa `BCV` activa pasa a `52,4500` con origen `MANUAL`, se registra en el historial de tasas con fecha/hora actual y los movimientos previamente guardados mantienen su `tasa_aplicada` congelada intacta.
- **Escenario 2 (Flujo alterno — separador decimal con punto o coma):**
  - **DADO** que estoy editando la tasa `PERSONALIZADA`,
  - **CUANDO** escribo `60.5` o `60,50`,
  - **ENTONCES** el sistema interpreta ambos como `60,5000` Bs./USD y permite guardarlos sin error.
- **Escenario 3 (Error — valor inválido):**
  - **DADO** que estoy en el formulario de tasas,
  - **CUANDO** ingreso `0`, `-45` o texto no numérico y pulso *"Guardar tasa"*,
  - **ENTONCES** el sistema rechaza el guardado, muestra un mensaje de error claro (`"Ingresa una tasa válida mayor a 0"`) y conserva intacta la tasa activa anterior.

#### US-02 — Actualizar tasa BCV desde API pública cuando hay internet `[Must have]`
> **Como** usuaria de Mili,  
> **quiero** pulsar un botón *"Actualizar tasa"* cuando tenga conexión,  
> **para** obtener la tasa BCV vigente sin tener que buscarla y teclearla manualmente.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — actualización exitosa con confirmación):**
  - **DADO** que el dispositivo tiene internet y la API pública devuelve una tasa BCV válida de `53,1250` Bs./USD,
  - **CUANDO** pulso *"Actualizar tasa"*,
  - **ENTONCES** la app muestra el valor obtenido (`53,1250`), su fecha/hora reportada y la opción *"Aplicar tasa"*; al confirmar, actualiza `BCV` con origen `API_EXTERNA` y guarda la entrada en el historial de tasas.
- **Escenario 2 (Flujo alterno — variación brusca detectada):**
  - **DADO** que la tasa `BCV` guardada es `50,0000` y la API devuelve `95,0000` (variación > 20%),
  - **CUANDO** recibo la respuesta,
  - **ENTONCES** la app muestra una advertencia visible de variación inusual y exige confirmación explícita antes de aplicar el cambio.
- **Escenario 3 (Error — sin red, timeout o respuesta inválida):**
  - **DADO** que no hay internet, la API tarda más del tiempo límite o devuelve formato inválido / `<= 0`,
  - **CUANDO** pulso *"Actualizar tasa"*,
  - **ENTONCES** la app conserva la última tasa válida sin modificarla, informa el motivo en lenguaje cotidiano y ofrece foco directo al campo de edición manual.

#### US-03 — Cambiar moneda de referencia e historial de tasas `[Must have / Should have]`
> **Como** usuaria de Mili,  
> **quiero** elegir si veo mis resúmenes y presupuestos en `USD` (por defecto) o `Bs.`, y consultar el historial de tasas `[Should have]`,  
> **para** analizar el presupuesto del hogar en la moneda que me resulte más cómoda.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — cambio de moneda de referencia):**
  - **DADO** que existen movimientos registrados en el ciclo actual con sus tasas congeladas (`monto_usd` y `monto_ves`),
  - **CUANDO** cambio `moneda_referencia` de `USD` a `VES` en Configuración,
  - **ENTONCES** los totales de ingresos, gastos y disponible del ciclo se muestran inmediatamente sumando el `monto_ves` congelado de cada movimiento, sin alterar ningún registro individual.
- **Escenario 2 (Flujo alterno — consulta de historial vacío):**
  - **DADO** que es el primer uso y aún no se ha actualizado ninguna tasa,
  - **CUANDO** abro el historial de tasas,
  - **ENTONCES** la app muestra un estado vacío orientando a registrar la primera tasa del día.

---

### ÉPICA EP-02: Registro Rápido de Gastos e Ingresos

#### US-04 — Registrar un gasto o ingreso en pocos toques `[Must have]`
> **Como** ama de casa venezolana,  
> **quiero** anotar un gasto o ingreso indicando monto, moneda (`Bs.`/`USD`), tipo de tasa, categoría y método de pago,  
> **para** llevar control exacto del día a día en menos de 10 segundos.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — gasto en Bs. con tasa BCV):**
  - **DADO** que la tasa `BCV` activa es `50,0000` y la referencia es `USD`,
  - **CUANDO** registro un `GASTO` de `1.250,00` `Bs.`, tasa `BCV`, categoría `Mercado`, método `PAGO_MOVIL` y pulso *"Guardar"*,
  - **ENTONCES** se guarda un `Movimiento` con `monto_original = 1250.00`, `moneda_original = VES`, `tasa_aplicada = 50.0000`, `monto_ves = 1250.00`, `monto_usd = 25.00`, aparece al inicio del listado del ciclo y el gasto total del ciclo aumenta en `25,00 USD`.
- **Escenario 2 (Flujo alterno — gasto en USD con tasa Personalizada):**
  - **DADO** que la tasa `PERSONALIZADA` es `60,0000`,
  - **CUANDO** registro un `GASTO` de `10` `USD` seleccionando `PERSONALIZADA` y `EFECTIVO_USD`,
  - **ENTONCES** se guarda `monto_usd = 10.00` y `monto_ves = 600.00` congelados con `tasa_aplicada = 60.0000`.
- **Escenario 3 (Flujo alterno — ingreso por remesa o sueldo):**
  - **DADO** que selecciono tipo `INGRESO`,
  - **CUANDO** registro `150` `USD`, categoría `Remesa`, método `ZELLE_TRANSFERENCIA`,
  - **ENTONCES** el disponible del ciclo aumenta en `150,00 USD` (sin afectar los topes de gasto por categoría).
- **Escenario 4 (Error — falta tasa activa o monto inválido):**
  - **DADO** que no existe tasa activa para el `TipoTasa` seleccionado, o el monto es vacío / `<= 0`,
  - **CUANDO** intento guardar el movimiento,
  - **ENTONCES** la app bloquea el guardado, explica qué falta (ej. *"Define primero la tasa BCV para convertir Bs. a USD"*) y ofrece acceso rápido para ingresarla sin perder los demás campos ya llenos.

#### US-05 — Editar y eliminar movimientos manteniendo integridad `[Must have]`
> **Como** usuaria de Mili,  
> **quiero** corregir o borrar un movimiento equivocado,  
> **para** mantener cuadradas las cuentas del hogar sin inconsistencias en deudas ni cuotas.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — edición de movimiento manual):**
  - **DADO** que existe un gasto manual de `25,00 USD`,
  - **CUANDO** cambio su categoría o corrijo el monto a `20,00 USD` manteniendo su tasa congelada original (o editando explícitamente la tasa),
  - **ENTONCES** se recalculan `monto_ves`/`monto_usd` solo para ese movimiento y los totales del ciclo se actualizan al instante.
- **Escenario 2 (Flujo alterno — eliminación de movimiento vinculado a cuota/fijo/abono):**
  - **DADO** que intento eliminar un `Movimiento` creado por una `Cuota`, `InstanciaGastoFijo` o `AbonoDeuda`,
  - **CUANDO** pulso *"Eliminar"*,
  - **ENTONCES** la app pide confirmación explícita explicando la reversión (la cuota vuelve a `PENDIENTE`, el fijo vuelve a `POR_CONFIRMAR` o el saldo de la deuda aumenta por ese abono) y solo ejecuta ambos cambios juntos al confirmar.
- **Escenario 3 (Error — cancelar eliminación):**
  - **DADO** que aparece el diálogo de confirmación de eliminación,
  - **CUANDO** pulso *"Cancelar"*,
  - **ENTONCES** ni el movimiento ni su entidad vinculada sufren cambios.

#### US-06 — Buscar, filtrar movimientos y gestionar categorías `[Should have]`
> **Como** usuaria de Mili,  
> **quiero** filtrar movimientos por categoría, método de pago, tipo, moneda o texto, y crear/renombrar/archivar categorías,  
> **para** encontrar rápido cuánto gasté en un rubro o adaptar la libreta a mi hogar.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — filtro combinado):**
  - **DADO** que existen movimientos de varias categorías y métodos en el ciclo,
  - **CUANDO** filtro por `Mercado` y `PAGO_MOVIL`,
  - **ENTONCES** el listado muestra únicamente las coincidencias y un subtotal de esos resultados en la moneda de referencia.
- **Escenario 2 (Flujo alterno — archivar categoría en uso):**
  - **DADO** que una categoría tiene movimientos históricos,
  - **CUANDO** elijo eliminarla/archivarla,
  - **ENTONCES** la app la archiva lógicamente para nuevos registros pero conserva su nombre visible en los movimientos históricos.
- **Escenario 3 (Error — nombre duplicado o vacío):**
  - **DADO** que ya existe la categoría `"Mercado"`,
  - **CUANDO** intento crear `" mercado "` o dejar el nombre vacío,
  - **ENTONCES** la app rechaza la creación e indica que el nombre es obligatorio y no puede repetirse.

---

### ÉPICA EP-03: Ciclos de Presupuesto, Topes y Resumen

#### US-07 — Configurar ciclo de presupuesto (mensual o quincenal) `[Must have]`
> **Como** ama de casa venezolana,  
> **quiero** elegir si mi presupuesto funciona por mes calendario, desde un día de corte o por quincena (1–15 / 16–fin de mes),  
> **para** que la app coincida con la forma en que entran mis ingresos y vencen mis pagos.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — modo quincenal):**
  - **DADO** que la fecha es `2026-12-27` y configuro `modalidad_ciclo = QUINCENAL`,
  - **CUANDO** abro el Inicio/Resumen,
  - **ENTONCES** el ciclo activo mostrado abarca del `2026-12-16` al `2026-12-31` y permite navegar a quincenas anteriores o siguientes.
- **Escenario 2 (Flujo alterno — mensual con día de corte):**
  - **DADO** que configuro `MENSUAL_CORTE` con `dia_corte = 28`,
  - **CUANDO** navego entre febrero y marzo de un año no bisiesto,
  - **ENTONCES** los límites de cada ciclo son exactos sin solapar ni omitir ningún día (`2027-01-28` a `2027-02-27`, `2027-02-28` a `2027-03-27`).
- **Escenario 3 (Error — día de corte fuera de rango):**
  - **DADO** que configuro `MENSUAL_CORTE`,
  - **CUANDO** intento ingresar un día de corte `< 1` o `> 28`,
  - **ENTONCES** la app rechaza el valor y explica que debe estar entre `1` y `28` para funcionar en todos los meses.

#### US-08 — Definir presupuesto global y topes por categoría `[Must have]`
> **Como** usuaria de Mili,  
> **quiero** establecer un presupuesto del ciclo y topes opcionales por categoría,  
> **para** saber visualmente cuánto puedo seguir gastando antes de pasarme.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — alerta visual por umbral):**
  - **DADO** que la categoría `Mercado` tiene un tope de `200,00 USD`,
  - **CUANDO** el gasto acumulado del ciclo en `Mercado` llega a `165,00 USD` (82,5%),
  - **ENTONCES** la app muestra indicador textual y de color accesible de estado *"Cerca del límite"* (`>= 80%`) y `35,00 USD` disponibles.
- **Escenario 2 (Flujo alterno — presupuesto excedido):**
  - **DADO** que el gasto en `Mercado` alcanza `215,00 USD`,
  - **CUANDO** visualizo los topes del ciclo,
  - **ENTONCES** muestra estado *"Excedido por 15,00 USD"* (no solo por color, también con texto/ícono accesible).
- **Escenario 3 (Flujo alterno — sin presupuesto configurado):**
  - **DADO** que la usuaria aún no ha fijado presupuesto global,
  - **CUANDO** visualiza el Inicio,
  - **ENTONCES** el disponible se calcula como `Ingresos - Gastos` del ciclo y se muestra una invitación discreta a fijar un tope opcional.

#### US-09 — Ver resumen claro del ciclo (categorías y métodos de pago) `[Must have / Should have]`
> **Como** usuaria de Mili,  
> **quiero** ver en una sola pantalla cuánto entró, cuánto gasté, cuánto me queda, cuánto está pendiente por pagar y cómo se reparte por categoría y método de pago `[Should have]`,  
> **para** entender a dónde se fue el dinero de la casa sin sacar cuentas a mano.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — separación real vs. pendiente):**
  - **DADO** que tengo `300,00 USD` en ingresos, `120,00 USD` en gastos pagados, una cuota pendiente de `25,00 USD` y un gasto fijo por confirmar estimado en `15,00 USD`,
  - **CUANDO** abro el Resumen del ciclo,
  - **ENTONCES** muestra claramente: Ingresos `300,00`, Gastado hasta hoy `120,00`, Disponible actual `180,00`, y en bloque separado **Pendiente en este ciclo: `40,00`** (`Disponible estimado tras pendientes: 140,00`).
- **Escenario 2 (Flujo alterno — estado vacío):**
  - **DADO** que un ciclo aún no tiene movimientos ni pendientes,
  - **CUANDO** abro el Resumen,
  - **ENTONCES** la pantalla muestra ceros claros y un botón principal para anotar el primer gasto o ingreso.

---

### ÉPICA EP-04: Gastos Fijos Recurrentes

#### US-10 — Gestionar gastos fijos y confirmarlos al monto real del ciclo `[Must have]`
> **Como** ama de casa venezolana,  
> **quiero** definir mis servicios fijos (luz, internet, condominio, colegio) y que cada ciclo aparezcan como *"Por confirmar"* para ajustar el monto/tasa real y pagarlos en un toque,  
> **para** no olvidar vencimientos ni registrar montos viejos cuando la tarifa cambia en Bs.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — generación idempotente del ciclo):**
  - **DADO** que existe un gasto fijo activo `"Internet"`, día `10`, estimado `1.500,00 Bs.`, frecuencia `MENSUAL`,
  - **CUANDO** entro al ciclo de diciembre varias veces,
  - **ENTONCES** se crea exactamente **una** `InstanciaGastoFijo` en estado `POR_CONFIRMAR` para ese ciclo (sin duplicados) y aparece en *"Pendientes"*.
- **Escenario 2 (Flujo alterno — confirmar y pagar ajustando el monto real):**
  - **DADO** que la instancia de `"Internet"` está en `POR_CONFIRMAR` con estimado `1.500,00 Bs.`,
  - **CUANDO** pulso *"Confirmar y pagar"*, cambio el monto a `1.680,00 Bs.`, verifico tasa/método y confirmo,
  - **ENTONCES** se crea el `Movimiento` tipo `GASTO` real por `1.680,00 Bs.` congelando la tasa del día y la instancia cambia a `PAGADO` vinculada a ese movimiento.
- **Escenario 3 (Flujo alterno — omitir por este ciclo):**
  - **DADO** que un servicio no aplicará este mes,
  - **CUANDO** marco la instancia como *"Omitir este ciclo"*,
  - **ENTONCES** desaparece de las alertas de vencimiento pendientes sin crear ningún `Movimiento` ni afectar la plantilla de meses futuros.
- **Escenario 4 (Caso borde — día de vencimiento 31 en febrero):**
  - **DADO** que un gasto fijo tiene `dia_vencimiento = 31`,
  - **CUANDO** se genera su instancia en febrero de 2027,
  - **ENTONCES** su fecha de vencimiento se ajusta a `2027-02-28`.

---

### ÉPICA EP-05: Compras en Cuotas (tipo Cashea o similares)

#### US-11 — Registrar una compra en cuotas con inicial y calendario automático `[Must have]`
> **Como** usuaria de Mili,  
> **quiero** anotar una compra en cuotas (indicando total, inicial, número de cuotas y cada cuántos días vencen),  
> **para** que la inicial cuente hoy en mi gasto y las cuotas futuras queden programadas en mis vencimientos.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — compra estilo Cashea):**
  - **DADO** que compro en una tienda un total de `100,00 USD`, inicial de `40,00 USD`, `3` cuotas cada `14` días, moneda de anclaje `USD`,
  - **CUANDO** guardo la compra en cuotas el `2026-12-27`,
  - **ENTONCES** se crea hoy un `Movimiento` tipo `GASTO` por `40,00 USD` (método `COMPRA_CUOTAS`), y se generan `3` `Cuota` en estado `PENDIENTE` por `20,00 USD` con vencimientos `2027-01-10`, `2027-01-24` y `2027-02-07`.
- **Escenario 2 (Caso borde — reparto con centavos residuales):**
  - **DADO** que el saldo restante es `100,00 USD` en `3` cuotas,
  - **CUANDO** se genera el plan de cuotas,
  - **ENTONCES** las cuotas quedan `33,33`, `33,33` y `33,34` USD (suma exacta `100,00 USD`).
- **Escenario 3 (Error — inicial mayor o igual al total):**
  - **DADO** que ingreso `monto_inicial >= monto_total` o `cantidad_cuotas < 1`,
  - **CUANDO** intento guardar,
  - **ENTONCES** la app bloquea el guardado y explica que la inicial debe ser menor que el total (si se pagó completo, sugiere registrarlo como gasto normal).

#### US-12 — Pagar una cuota pendiente en Bs. o USD `[Must have]`
> **Como** usuaria de Mili,  
> **quiero** marcar una cuota pendiente como pagada eligiendo si la cancelé en `Bs.` o `USD` y con qué tasa,  
> **para** que se refleje en el gasto del ciclo actual con la tasa real del día en que pagué.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — cuota anclada en USD pagada en Bs.):**
  - **DADO** que la cuota #1 de `20,00 USD` está `PENDIENTE` y la tasa `BCV` del día es `55,0000`,
  - **CUANDO** pulso *"Marcar pagada"* eligiendo moneda `Bs.` y método `PAGO_MOVIL`,
  - **ENTONCES** el sistema prellena `1.100,00 Bs.`, al confirmar crea un `Movimiento` tipo `GASTO` por `1.100,00 Bs.` (`20,00 USD` congelados a `55,0000`), y la cuota pasa a `PAGADA`.
- **Escenario 2 (Flujo alterno — ajuste por monto real pagado con leve diferencia de tasa):**
  - **DADO** que el comercio cobró un monto ligeramente distinto en `Bs.` al redondeo exacto,
  - **CUANDO** la usuaria edita el monto o la tasa al pagar la cuota,
  - **ENTONCES** la app guarda el monto real pagado como `GASTO` congelando la tasa aplicada y marca la cuota como `PAGADA`.

---

### ÉPICA EP-06: Deudas, Préstamos y Fiado

#### US-13 — Registrar deudas bilaterales y abonos parciales multimoneda `[Must have]`
> **Como** ama de casa venezolana,  
> **quiero** anotar lo que debo (fiado en la bodega, préstamos recibidos) y lo que me deben, y registrar abonos parciales en `Bs.` o `USD`,  
> **para** saber exactamente cuánto queda pendiente y reflejar el pago/cobro real en mi presupuesto.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — abono parcial en Bs. a deuda en USD):**
  - **DADO** que existe una deuda `DEBO` a *"Bodega La Esquina"* anclada en `USD` por `30,00 USD`, y la tasa `BCV` es `50,0000`,
  - **CUANDO** registro un abono de `500,00 Bs.` (`PAGO_MOVIL`),
  - **ENTONCES** se descuenta `10,00 USD` del saldo (nuevo saldo `20,00 USD`, estado `PARCIAL`) y se crea un `Movimiento` tipo `GASTO` por `500,00 Bs.` (`10,00 USD` congelados).
- **Escenario 2 (Flujo alterno — abono a "Me deben"):**
  - **DADO** que existe una cuenta `ME_DEBEN` por `25,00 USD`,
  - **CUANDO** registro un cobro de `25,00 USD`,
  - **ENTONCES** la deuda pasa a estado `SALDADA` (`0,00`) y se crea un `Movimiento` tipo `INGRESO` por `25,00 USD`.
- **Escenario 3 (Caso borde — diferencia mínima de 0,01 por redondeo en Bs.):**
  - **DADO** que el saldo restante es `10,00 USD` y el abono en `Bs.` equivale a `10,01 USD` por redondeo,
  - **CUANDO** confirmo el abono,
  - **ENTONCES** la app cierra el saldo exactamente en `0,00 USD` (`SALDADA`) sin dejar saldos negativos ni errores.
- **Escenario 4 (Error — sobrepago no válido):**
  - **DADO** que el saldo pendiente es `20,00 USD`,
  - **CUANDO** intento registrar un abono equivalente a `25,00 USD`,
  - **ENTONCES** la app bloquea el registro e indica el saldo máximo pendiente (`20,00 USD`).

---

### ÉPICA EP-07: Alertas, Recordatorios `.ics` y Modo Discreto

#### US-14 — Ver alertas de próximos vencimientos y vencidos dentro de la app `[Must have]`
> **Como** usuaria de Mili,  
> **quiero** ver un banner claro en el inicio cuando haya gastos fijos, cuotas o deudas próximas a vencer o vencidas,  
> **para** planificar mis pagos a tiempo sin depender de notificaciones push que pueden fallar.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — banner con próximos y vencidos):**
  - **DADO** que `aviso_vencimiento_dias = 3`, hoy es `2026-12-27`, hay una cuota que venció el `2026-12-26` y un servicio que vence el `2026-12-29`,
  - **CUANDO** abro la pantalla de Inicio,
  - **ENTONCES** se muestra un resumen visible con `1 vencido` y `1 próximo a vencer`, con acceso directo a pagarlos o confirmarlos.
- **Escenario 2 (Flujo alterno — sin vencimientos):**
  - **DADO** que no existen pagos vencidos ni próximos dentro del umbral,
  - **CUANDO** abro el Inicio,
  - **ENTONCES** el banner no estorba la pantalla (o muestra un estado discreto *"Todo al día"*).

#### US-15 — Descargar recordatorio `.ics` al calendario del teléfono `[Should have]`
> **Como** usuaria de Mili,  
> **quiero** descargar un evento `.ics` de una cuota, gasto fijo o deuda con fecha,  
> **para** que la alarma del calendario de mi teléfono me avise aunque Mili esté cerrada.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — descarga válida RFC 5545):**
  - **DADO** que estoy viendo una `Cuota`, `InstanciaGastoFijo` o `DeudaFiado` con fecha de vencimiento,
  - **CUANDO** pulso *"Agregar al calendario (.ics)"*,
  - **ENTONCES** se genera localmente y se descarga un archivo `.ics` válido con título, monto esperado, moneda y recordatorio previo (`VALARM`), sin usar ningún servidor externo.
- **Escenario 2 (Error — deuda sin fecha objetivo):**
  - **DADO** que una `DeudaFiado` no tiene fecha objetivo configurada,
  - **CUANDO** visualizo la deuda,
  - **ENTONCES** el botón `.ics` indica que primero debe asignarse una fecha de vencimiento.

#### US-16 — Activar modo discreto en un toque `[Must have]`
> **Como** usuaria de Mili,  
> **quiero** ocultar o mostrar rápidamente todos los montos monetarios en la pantalla principal,  
> **para** abrir la libreta en la calle o frente a otras personas sin exponer las cuentas de la casa.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — enmascarar montos):**
  - **DADO** que `modo_discreto` está desactivado,
  - **CUANDO** pulso el icono de ocultar montos en el Inicio,
  - **ENTONCES** todos los importes visibles en resúmenes, presupuestos, listas y deudas se reemplazan por `••••••` y la preferencia persiste al recargar la app hasta que vuelva a pulsar mostrar.
- **Escenario 2 (Flujo alterno — accesibilidad):**
  - **DADO** que `modo_discreto` está activo,
  - **CUANDO** un lector de pantalla lee el valor oculto,
  - **ENTONCES** anuncia `"Monto oculto"` en lugar de revelar el importe numérico.

---

### ÉPICA EP-08: Respaldo, Restauración JSON y Exportación CSV

#### US-17 — Exportar e importar respaldo JSON versionado `[Must have]`
> **Como** usuaria de Mili,  
> **quiero** guardar una copia completa en archivo JSON y restaurarla (reemplazando o fusionando sin duplicar),  
> **para** no perder nunca los registros de mi hogar aunque cambie de teléfono o limpie el navegador.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — exportación):**
  - **DADO** que tengo datos cargados en Mili,
  - **CUANDO** pulso *"Exportar respaldo (JSON)"*,
  - **ENTONCES** se descarga un archivo `.json` con `schema_version`, fecha de exportación y todas las colecciones, y se actualiza `ultima_exportacion_en` en Configuración.
- **Escenario 2 (Camino feliz — restauración en modo Reemplazar):**
  - **DADO** que cargo un archivo JSON válido y elijo *"Reemplazar todo"*,
  - **CUANDO** confirmo la acción tras revisar el resumen previo (cantidad de movimientos, deudas, tasas y fecha del archivo),
  - **ENTONCES** todos los datos locales se sustituyen atómicamente por los del archivo y la UI refleja los nuevos totales sin duplicados.
- **Escenario 3 (Flujo alterno — restauración en modo Fusionar por ID):**
  - **DADO** que tengo movimientos locales con IDs `A, B` e importo un JSON con IDs `B, C`,
  - **CUANDO** elijo *"Fusionar sin duplicar"*,
  - **ENTONCES** quedan `A, B, C` (sin duplicar `B`, preservando integridad de relaciones) y se muestra un resumen de cuántos registros nuevos se agregaron y cuántos se omitieron por ya existir.
- **Escenario 4 (Error — archivo corrupto, JSON inválido o versión incompatible):**
  - **DADO** que selecciono un archivo truncado, que no es JSON válido, sin campos obligatorios o con `schema_version` futura no soportada,
  - **CUANDO** intento importarlo,
  - **ENTONCES** la app rechaza la operación **antes** de tocar cualquier dato local, muestra un error comprensible y los datos actuales permanecen 100% intactos.

#### US-18 — Exportar movimientos a CSV seguro y ver recordatorio de respaldo `[Should have]`
> **Como** usuaria de Mili,  
> **quiero** exportar mis movimientos a CSV para abrirlos en Excel/Sheets y recibir un aviso discreto si llevo varios días sin respaldar,  
> **para** compartir cuentas en familia y mantener protegidos mis datos.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — exportación CSV con prevención de inyección):**
  - **DADO** que existe un movimiento cuya nota empieza con `=SUM(A1:A2)`,
  - **CUANDO** exporto a CSV,
  - **ENTONCES** el archivo incluye cabeceras claras (fecha, tipo, categoría, método, monto original, moneda, tasa aplicada, monto USD, monto Bs., nota) y la celda de nota se exporta neutralizada (`'=SUM(A1:A2)`).
- **Escenario 2 (Flujo alterno — recordatorio de respaldo):**
  - **DADO** que han pasado más de `7` días desde `ultima_exportacion_en` (o nunca se ha respaldado y existen `>= 5` movimientos),
  - **CUANDO** abro la app,
  - **ENTONCES** aparece un aviso no bloqueante con acceso directo a *"Exportar respaldo"*.

---

### ÉPICA EP-09: Experiencia PWA Instalable y Offline

#### US-19 — Instalar Mili y operar 100% offline tras primera carga `[Must have]`
> **Como** ama de casa venezolana,  
> **quiero** instalar Mili en la pantalla de inicio de mi teléfono y abrirla aunque no tenga internet,  
> **para** usarla igual que una aplicación nativa y reducir el riesgo de que el navegador borre mis datos.

**Criterios de aceptación (Gherkin):**
- **Escenario 1 (Camino feliz — uso completo en modo avión):**
  - **DADO** que ya cargué Mili al menos una vez con conexión,
  - **CUANDO** activo el modo avión, cierro y vuelvo a abrir Mili desde el ícono de inicio,
  - **ENTONCES** la app carga completa, permite registrar/editar gastos, tasas manuales, fijos, cuotas, deudas y exportar respaldos JSON/CSV sin errores bloqueantes ni pantallas en blanco.
- **Escenario 2 (Flujo alterno — actualización de versión disponible):**
  - **DADO** que se publica una nueva versión de Mili y hay conexión,
  - **CUANDO** la nueva versión queda lista en segundo plano,
  - **ENTONCES** la app muestra un aviso no intrusivo *"Nueva versión disponible — Actualizar"* para no interrumpir un formulario en curso ni perder datos locales.
- **Escenario 3 (Error — estado inicial sin conexión en primera visita):**
  - **DADO** que la usuaria nunca ha cargado la app en ese dispositivo y no hay red,
  - **CUANDO** el navegador falla al descargarla,
  - **ENTONCES** se reconoce como limitación natural de la primera visita web (documentado en la guía de instalación).
