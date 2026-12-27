# Alcance del MVP — Mili (Mi Libretica)

> **Estado:** Borrador para aprobación de Gate 1 (Fase 1: Planificación y Viabilidad)  
> **Versión:** 0.1.0  
> **Fecha:** 2026-12-27

---

## 1. Criterio Rector del MVP

Entregar una primera versión funcional, confiable y agradable de **Mili - Mi Libretica** que resuelva el problema diario del hogar venezolano (**anotar rápido en Bs. o USD, respetar la tasa del día, vigilar el presupuesto del ciclo y no perder de vista vencimientos, cuotas ni deudas**) operando al 100% sin conexión ni servidor propio.

---

## 2. Funcionalidades INCLUIDAS en el MVP (*In-Scope*)

### 2.1 Movimientos diarios (Gastos e Ingresos)
- Registro rápido, edición y eliminación de **gastos** e **ingresos** (sueldo, remesas, bonos, entradas extras).
- Campos base: tipo, monto, moneda (`Bs.` o `USD`), tipo de tasa aplicada (`BCV` o `Personalizada`), tasa congelada del movimiento, fecha, categoría, método de pago y nota opcional.
- Categorías predefinidas adaptadas al hogar venezolano (ej. mercado/alimentos, servicios, transporte, salud, colegio/niños, hogar/limpieza, cuidado personal, otros) con capacidad de crear, renombrar o archivar categorías.
- Búsqueda y filtrado de movimientos por ciclo, categoría, tipo, moneda y método de pago.

### 2.2 Multimoneda y Gestión de Tasas
- Soporte para **bolívares (`VES` / `Bs.`)** y **dólares (`USD`)**.
- **Moneda de referencia configurable** para resúmenes y presupuestos (**`USD` por defecto**, cambiable a `Bs.`).
- Almacenamiento local de dos tasas activas independientes: **BCV** y **Personalizada**, editables manualmente en cualquier momento sin conexión.
- Acción manual **"Actualizar tasa"** que consulta una API pública gratuita compatible con CORS cuando hay internet, muestra la nueva tasa para confirmación/aplicación y ofrece respaldo inmediato a carga manual si falla o no hay red.
- **Tasa histórica congelada:** cada movimiento conserva de forma inmutable la tasa y el equivalente en la otra moneda con los que fue registrado, de modo que los reportes pasados no cambien cuando varíe el dólar.
- Aceptación de coma (`,`) o punto (`.`) al ingresar montos en el teclado móvil.

### 2.3 Métodos de Pago (Etiqueta por movimiento)
- Etiquetado en cada gasto/ingreso (sin llevar saldos reales por cuenta ni transferencias entre billeteras):
  - Pago Móvil
  - Efectivo en Bs.
  - Efectivo en USD
  - Punto de venta / Tarjeta
  - Zelle y transferencias bancarias internacionales
  - Binance / USDT y billeteras digitales
  - Compra en cuotas (ej. Cashea o similares)
- Resumen del gasto acumulado por método de pago en el ciclo.

### 2.4 Ciclos de Presupuesto y Topes por Categoría
- **Ciclo configurable:**
  - **Mensual:** mes calendario (día 1 al último día) o mes desde día de corte configurable.
  - **Quincenal:** dos periodos por mes (ej. días 1–15 y 16–fin de mes).
- Presupuesto global del ciclo y **topes opcionales por categoría** con indicadores claros de avance (disponible, cerca del límite, excedido).
- Pantalla de resumen claro: total de ingresos, total de gastos, disponible del ciclo, distribución por categoría y por método de pago (todo expresado en la moneda de referencia y con equivalencia rápida).

### 2.5 Gastos Fijos Recurrentes
- Alta, edición y pausa/eliminación de gastos fijos (luz, agua, internet, condominio, colegio, teléfono, gas, etc.) con periodicidad, día de vencimiento, monto y moneda estimada.
- En cada ciclo, cada gasto fijo se genera como **"Pendiente por confirmar"** para que la usuaria ajuste el monto y la tasa real de ese mes y lo marque como pagado en un solo toque (creando el gasto real correspondiente).

### 2.6 Compras en Cuotas (tipo Cashea o similares)
- Registro de compra financiada en cuotas: comercio/concepto, monto total, monto inicial, moneda de anclaje (`USD` por defecto), cantidad de cuotas (ej. 3 cuotas) y frecuencia (ej. cada 14 días).
- Acción automática al guardar: registra la **inicial** como gasto pagado hoy y genera el calendario de **cuotas pendientes** en la sección de deudas y vencimientos.
- Al marcar una cuota como pagada (en Bs. o USD), se congela la tasa del día y se registra automáticamente el gasto real vinculado.

### 2.7 Deudas, Préstamos y Fiado
- Gestión bilateral: **"Lo que debo"** (fiado en bodega/abasto, préstamos recibidos, cuotas pendientes) y **"Lo que me deben"** (préstamos otorgados).
- Cada registro guarda su **moneda de anclaje** (`USD` o `Bs.`), saldo pendiente y fecha objetivo opcional.
- **Abonos parciales o pago total** en `Bs.` o `USD` congelando la tasa del día del pago: cada abono reduce el saldo pendiente y genera el gasto real (si pago lo que debo) o ingreso real (si cobro lo que me deben).

### 2.8 Recordatorios, Privacidad Local y Respaldos
- **Alertas dentro de la app:** aviso visible en la pantalla de inicio con vencimientos próximos y vencidos (gastos fijos, cuotas y deudas con fecha).
- **Exportación `.ics`:** descarga opcional de evento de recordatorio para añadirlo al calendario nativo del teléfono.
- **Modo discreto:** botón rápido en el inicio para ocultar o mostrar los montos monetarios en pantalla.
- **Respaldo y restauración manual:**
  - Exportación **JSON** versionado (incluye todos los datos, configuración, categorías, historial de tasas, fijos, cuotas y deudas).
  - Importación **JSON** con validación de esquema previa y elección entre *Reemplazar todo* o *Fusionar sin duplicar (por ID)*.
  - Exportación **CSV** legible para hojas de cálculo (Excel / Google Sheets).
- **Indicador de antigüedad de respaldo:** aviso discreto dentro de la app si ha pasado tiempo sin exportar una copia.

### 2.9 Experiencia PWA, Offline y Localización
- Instalable en la pantalla de inicio del móvil y funcional sin conexión tras la primera carga.
- Interfaz en español de Venezuela (`es-VE`), pensada para teléfonos móviles y accesible (estándares a cuantificar en Fase 2 y diseñar en Fase 3).

---

## 3. Funcionalidades EXCLUIDAS del MVP (*Out-of-Scope*)

Para evitar la expansión descontrolada del alcance (*scope creep*), los siguientes elementos quedan **explícitamente fuera** del MVP:

| Funcionalidad excluida | Razón | Horizonte sugerido |
|---|---|---|
| Lista de compras inteligente y comparador de precios por comercio | Amplía significativamente el modelo de datos y desvía el foco del control rápido de gastos | Fase evolutiva v1.x |
| Adjuntar fotos de facturas/tickets y lectura OCR | Consume cuota de almacenamiento local y añade complejidad de rendimiento offline | Fase evolutiva v1.x / v2 |
| Cuentas de usuario, inicio de sesión y backend propio | Contradice la premisa *100% local sin backend* del MVP y añade costos/superficie de ataque | Solo si se decide v2 con nube |
| Sincronización familiar multi-dispositivo en la nube | Requiere servidor, resolución de conflictos, autenticación y política de privacidad remota | v2 |
| Saldos reales por cuenta/billetera y transferencias/cambios entre divisas | El MVP prioriza rapidez etiquetando el método de pago; llevar contabilidad de cajas completas aumenta la fricción diaria | v1.x opcional |
| Otras monedas (`EUR`, `COP`, etc.) | El caso principal es `Bs.`/`USD`; agregar más monedas multiplica combinaciones de conversión | v1.x si hay demanda |
| Bloqueo por PIN local | No fue priorizado en el MVP; el modo discreto cubre la privacidad visual cotidiana | v1.x |
| Notificaciones *push* en segundo plano con la app cerrada | Requiere servidor push y presenta fuertes restricciones en iOS/Safari | Evaluar solo con backend |
| Scraping directo o proxy propio hacia el sitio del BCV | Requiere infraestructura de servidor propia | Evaluar solo si APIs públicas dejan de ser viables |
| Conexión automática con bancos, Zelle o Binance | Riesgos de seguridad, cumplimiento y falta de APIs abiertas para personas naturales | No previsto |
| Etiqueta separada de Biopago / Carnet de la Patria | No seleccionada en descubrimiento inicial (puede cubrirse como categoría/nota o añadirse en v1.x) | v1.x / configurable |

---

## 4. Adaptación del Playbook SDLC a PWA 100% Local-First

Se preservan las **8 fases** y toda la estructura de directorios estándar del Playbook, adaptando los artefactos originalmente pensados para backend:

| Artefacto del Playbook | Adaptación honesta para **Mili** (PWA estática *local-first*) |
|---|---|
| `docs/03_arquitectura/openapi.yaml` | Documenta el contrato consumido de la API externa pública de tasa BCV y/o la especificación formal del contrato de datos de respaldo/importación JSON (sin inventar endpoints de backend inexistentes). |
| `Dockerfile` y `docker-compose.yml` | Empaquetado reproducible de los artefactos estáticos en un servidor web ligero para levantar y verificar la PWA localmente con un solo comando. |
| `infra/` (IaC) | Configuración declarativa de despliegue estático seguro (cabeceras de seguridad, caché de servicio offline, CSP) y monitoreo básico disponible para sitios estáticos. |
| `tests/performance/` | Pruebas automatizadas de rendimiento cliente (presupuesto de peso de bundle, tiempos de carga/interacción móvil, latencia de lectura/escritura local y auditoría PWA) en lugar de pruebas de carga HTTP de servidor. |
| `/health` y `/ready` | Verificación de salud del sitio estático / recurso de diagnóstico en despliegue y comprobación de disponibilidad offline en CI/CD y runbooks. |
| Fase 8 (Observabilidad) | Diagnóstico local sin envío de PII (registro estructurado en consola/buffer local exportable manualmente para soporte, métricas de rendimiento sintéticas y plantilla de post-mortem para incidentes de despliegue o de corrupción de esquema). |

---

## 5. Control de Alcance

Cualquier solicitud de una nueva característica durante las Fases 2 a 5 que figure en la Sección 3 o no esté contemplada en la Sección 2 deberá registrarse como **propuesta para una iteración posterior** (backlog v1.x/v2) o requerirá aprobación explícita para reabrir el Gate 1 y actualizar requisitos, arquitectura y pruebas.
