# Project Charter — Mili (Mi Libretica)

> **Estado:** Borrador para aprobación de Gate 1 (Fase 1: Planificación y Viabilidad)  
> **Versión:** 0.1.0  
> **Fecha:** 2026-12-27  
> **Tipo de producto:** Aplicación web progresiva (PWA) *local-first* y *mobile-first*

---

## 1. Resumen Ejecutivo

**Mili - Mi Libretica** traslada al teléfono la clásica libreta o agendita donde el ama de casa venezolana anota los gastos del mercado, los servicios de la quincena, el fiado en la bodega, las cuotas de compra y la tasa del dólar del día. Funciona completamente sin conexión a internet y sin necesidad de crear cuentas ni depender de servidores propios, permitiendo registrar gastos en segundos en bolívares (Bs.) o dólares (USD), preservar el valor histórico de cada registro con la tasa congelada de ese día y saber en todo momento cuánto dinero queda disponible en el ciclo.

---

## 2. Análisis del Problema

### 2.1 Situación actual
En Venezuela, la administración cotidiana del hogar enfrenta fricciones concretas que las aplicaciones de finanzas genéricas no resuelven bien:
- **Economía bimonetaria con tasas cambiantes:** los ingresos (sueldo, bonos, remesas) y los gastos ocurren simultáneamente en Bs. y USD, aplicando tanto la tasa oficial del BCV como tasas de referencia personalizadas.
- **Pérdida de precisión histórica:** al anotar solo en Bs. o al recalcular todo con la tasa de hoy, se distorsiona cuánto se gastó realmente días o meses atrás.
- **Fragmentación de métodos de pago:** en una misma semana se paga con Pago Móvil, efectivo en Bs., efectivo en USD, punto de venta, Zelle/transferencias, Binance/USDT y compras en cuotas (tipo Cashea).
- **Compromisos variables y escalonados:** los servicios (luz, internet, condominio, colegio) cambian de monto en Bs. cada ciclo; las compras en cuotas vencen cada cierto número de días; y el fiado o los préstamos familiares suelen pagarse en abonos parciales.
- **Conectividad y dispositivos heterogéneos:** los cortes eléctricos, datos móviles costosos o intermitentes y teléfonos de gama media o baja exigen una herramienta ligera que no dependa de internet ni de la nube para abrir o anotar.
- **Limitaciones de la libreta física:** la libreta de papel es rápida y familiar, pero no suma automáticamente, no convierte entre Bs. y USD, no alerta próximos vencimientos y se pierde o deteriora fácilmente.

### 2.2 Perfil de usuario final
- **Usuaria principal:** ama de casa venezolana que administra el presupuesto del hogar desde su teléfono celular (Android o iOS), habituada a la metáfora de la libreta/agenda y a pagos cotidianos en Bs. y USD. Nivel técnico cotidiano (sin conocimientos financieros ni contables formales).
- **Beneficiarios indirectos:** integrantes del hogar que se benefician de presupuestos más claros, previsión de vencimientos y resúmenes exportables (CSV) cuando se requiere revisar cuentas en familia fuera de la app.

### 2.3 Valor esperado
1. **Claridad inmediata:** responder en un vistazo *"¿cuánto me queda para la quincena/mes y a dónde se fue la plata?"*.
2. **Ahorro de tiempo y reducción de errores:** eliminar cálculos manuales con calculadora entre Bs., USD y distintas tasas.
3. **Control preventivo de vencimientos:** evitar recargos u olvidos en gastos fijos, cuotas tipo Cashea y deudas/fiado.
4. **Soberanía y privacidad:** los datos del hogar viven en el dispositivo de la usuaria, sin registro de cuentas, publicidad ni envío de información financiera personal a terceros.

---

## 3. Principios Rectores del Producto

- **Local-first y offline-first:** todas las funciones críticas operan al 100% sin conexión.
- **Mobile-first y uso cotidiano:** diseñado primero para pantalla vertical, una mano y conectividad intermitente.
- **Cero suposiciones contables rígidas:** los registros históricos congelan la tasa usada ese día; los gastos fijos se confirman al monto real del ciclo.
- **Privacidad por diseño:** cero PII obligatoria, cero backend propio en el MVP, modo discreto visible para ocultar montos.
- **Sin sobre-ingeniería:** cumplimiento fiel del Playbook SDLC adaptado honestamente a una PWA estática local-first.

---

## 4. Métricas de Éxito (KPIs del MVP)

| ID | KPI | Definición / Cómo se mide | Meta del MVP |
|---|---|---|---|
| KPI-01 | **Rapidez de registro diario** | Tiempo medio desde abrir la app lista para usar hasta guardar un gasto típico (monto, moneda, categoría y método de pago) en pruebas de usabilidad/E2E móvil. | <= 10 segundos (<= 5 interacciones táctiles) |
| KPI-02 | **Operatividad sin conexión** | Porcentaje de flujos principales (registro de gasto/ingreso, edición de tasa manual, presupuestos, fijos, cuotas, deudas, respaldo JSON y exportación CSV) ejecutables en modo avión tras la primera carga. | 100% de flujos principales operativos offline |
| KPI-03 | **Integridad de respaldo y restauración** | Porcentaje de registros, tasas históricas, relaciones cuota-gasto y metadatos recuperados sin pérdida ni duplicados al exportar e importar JSON (modos *Reemplazar* y *Fusionar*). | 100% de integridad verificada en pruebas automatizadas |
| KPI-04 | **Exactitud de conversión multimoneda** | Desviación acumulada permitida en cálculos de conversión Bs./USD, abonos parciales y resúmenes mensuales con tasa histórica congelada frente a casos de prueba de referencia. | 0 errores de redondeo/cálculo fuera de la tolerancia mínima de moneda (0,01) |

*(Nota: los KPIs de negocio post-lanzamiento —como retención a 30 días o frecuencia semanal de respaldo— solo podrán medirse en una fase futura si se incorpora analítica opcional respetuosa de la privacidad con consentimiento explícito; en el MVP no hay telemetría hacia servidores externos.)*

---

## 5. Evaluación de Viabilidad

### 5.1 Viabilidad técnica
- **Alta:** las aplicaciones web instalables (PWA) actuales soportan ejecución offline, almacenamiento persistente local en el navegador, descarga/carga de archivos (JSON, CSV, `.ics`) e instalación en pantalla de inicio tanto en Android como en iOS.
- **Restricciones clave a gestionar:**
  - En iOS/Safari, los navegadores pueden limpiar el almacenamiento local de sitios poco visitados si no están instalados en la pantalla de inicio o tras largos periodos sin uso; esto hace crítico el flujo de respaldo manual y recordatorios dentro de la app.
  - La consulta directa al sitio oficial del BCV desde el navegador está bloqueada por políticas de origen cruzado (CORS); por ello se requiere un servicio público compatible con CORS como opción de conveniencia y **no** como dependencia bloqueante.
  - Sin servidor de notificaciones push, no es posible garantizar alertas en segundo plano con la app cerrada (especialmente en iOS/Safari); se mitiga con alertas visibles al abrir y exportación `.ics` al calendario del teléfono.

### 5.2 Viabilidad operativa y económica
- **Costo estimado de infraestructura del MVP:** USD 0/mes en un escenario base de publicación como sitio estático bajo HTTPS en capas gratuitas de alojamiento web.
- **Supuestos de costo:** sin backend propio, sin base de datos remota, sin envío de notificaciones push ni almacenamiento de archivos multimedia (fotos de recibos fuera del MVP).
- **Rango de incertidumbre:** USD 0 a USD 15/mes si en el futuro se decidiera contratar dominio propio o un servicio intermedio mínimo para consultar tasas o habilitar sincronización.

### 5.3 Dependencias e integraciones de terceros
- **API pública gratuita compatible con CORS (opcional):** utilizada únicamente cuando la usuaria pulsa *"Actualizar tasa"*. Su indisponibilidad no bloquea ninguna función principal.
- **Calendario nativo del dispositivo (estándar `.ics`):** integración mediante descarga de archivo de evento estándar, sin permisos invasivos ni APIs propietarias.
- **Sistema de archivos / hoja de compartir del móvil:** para guardar o recuperar respaldos JSON y exportaciones CSV.

### 5.4 Supuestos declarados (sujetos a validación en Gate 1)
1. Cada deuda o compra en cuotas define su **moneda de anclaje** (`USD` por defecto en compras tipo Cashea; elegible `USD` o `Bs.` en fiado/préstamos), y cada abono o pago congela la tasa vigente del día en que se paga.
2. El archivo de respaldo JSON incluye versión de esquema y ofrece dos modos de importación con validación previa: *Reemplazar todo* o *Fusionar sin duplicar (por identificador único)*. El formato CSV es exclusivamente de exportación para hojas de cálculo.
3. La interfaz se presenta en español de Venezuela (`es-VE`), aceptando coma o punto como separador decimal al escribir montos en el teclado móvil.
4. La selección de stack tecnológico, mecanismo de almacenamiento local y proveedor de alojamiento estático se pospone explícitamente a la **Fase 3 (ADRs)** conforme a las prohibiciones de la Fase 1 del Playbook.

---

## 6. Estimación Referencial por Fases (con Incertidumbre)

Las estimaciones siguientes asumen desarrollo asistido por agente de IA con revisión *Human-in-the-Loop* ágil en cada Gate y sin cambios mayores de alcance tras Gate 2:

- **Fase 1 (Planificación y Viabilidad):** 1 sesión de trabajo *(baja incertidumbre)*.
- **Fase 2 (Análisis de Requisitos):** 1 sesión de trabajo *(baja incertidumbre)*.
- **Fase 3 (Diseño UX/UI y Arquitectura + ADRs):** 1 a 2 sesiones *(incertidumbre media: depende de la evaluación de API pública de tasa BCV y revisión de diseño)*.
- **Fases 4 y 5 (Desarrollo + QA en paralelo):** 3 a 6 sesiones incrementales *(incertidumbre media-alta: incluye pruebas E2E móvil, casos borde multimoneda y validación de accesibilidad)*.
- **Fases 6, 7 y 8 (Documentación viva, CI/CD estático y observabilidad local):** 1 a 2 sesiones *(incertidumbre baja-media: depende de si el repositorio se conecta a un hosting remoto)*.

---

## 7. Adaptación del Playbook SDLC

Dado que el MVP es una PWA 100% local-first sin backend propio, se mantienen las **8 fases y la estructura completa de directorios** del Playbook adaptando con honestidad los entregables orientados a servidor (detalle completo en [mvp_scope.md](file:///home/antigravity/mili/docs/01_planificacion/mvp_scope.md)).

---

## 8. Gate de Salida (Fase 1)

Este documento requiere aprobación explícita junto con [mvp_scope.md](file:///home/antigravity/mili/docs/01_planificacion/mvp_scope.md) y [risk_matrix.md](file:///home/antigravity/mili/docs/01_planificacion/risk_matrix.md) antes de iniciar la **Fase 2 (Análisis de Requisitos)**.
