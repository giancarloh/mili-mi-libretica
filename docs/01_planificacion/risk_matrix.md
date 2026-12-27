# Matriz de Riesgos — Mili (Mi Libretica)

> **Estado:** Borrador para aprobación de Gate 1 (Fase 1: Planificación y Viabilidad)  
> **Versión:** 0.1.0  
> **Fecha:** 2026-12-27

---

## 1. Escala de Evaluación

- **Probabilidad (P):** `1` Muy baja · `2` Baja · `3` Media · `4` Alta · `5` Muy alta
- **Impacto (I):** `1` Insignificante · `2` Menor · `3` Moderado · `4` Alto · `5` Crítico
- **Severidad (`P × I`):**
  - `1–5`: **Baja**
  - `6–11`: **Media**
  - `12–16`: **Alta**
  - `17–25`: **Crítica**

---

## 2. Resumen de Riesgos

| ID | Riesgo | Categoría | P | I | Severidad | Prioridad |
|---|---|---|---:|---:|---:|---|
| R-01 | Pérdida de datos locales (limpieza de navegador, evicción en iOS/Safari, daño o extravío del móvil) | Técnico / Datos | 4 | 5 | **20 (Crítica)** | Alta |
| R-02 | Indisponibilidad, CORS roto, cambio de formato o dato erróneo en la API pública de tasa BCV | Técnico / Integración | 4 | 3 | **12 (Alta)** | Alta |
| R-03 | Errores de redondeo o distorsión histórica al convertir entre Bs., USD y distintas tasas | Dominio / Datos | 3 | 5 | **15 (Alta)** | Alta |
| R-04 | Corrupción o duplicación de registros al importar un respaldo JSON o cambiar versiones de esquema | Técnico / Datos | 3 | 5 | **15 (Alta)** | Alta |
| R-05 | Abandono por lentitud o fricción en teléfonos gama baja y mala conectividad | UX / Rendimiento | 3 | 4 | **12 (Alta)** | Alta |
| R-06 | Exposición visual o accidental de montos familiares en un teléfono compartido | Seguridad / Privacidad | 3 | 3 | **9 (Media)** | Media |
| R-07 | Expectativa errónea de notificaciones en segundo plano con la app cerrada (sin servidor push) | Producto / Operativo | 4 | 2 | **8 (Media)** | Media |
| R-08 | Confusión contable entre cuota generada, abono parcial y gasto fijo pendiente vs. pagado | Dominio / UX | 3 | 4 | **12 (Alta)** | Alta |

---

## 3. Detalle y Planes de Mitigación

### R-01: Pérdida de datos locales
- **Descripción:** Al ser 100% *local-first* sin respaldo automático en la nube en el MVP, los datos pueden perderse si la usuaria borra datos del navegador, el sistema operativo (especialmente Safari/iOS) purga almacenamiento de sitios poco activos, se formatea el teléfono o este se extravía/daña.
- **Indicador de disparo:** cambio de dispositivo, falta de respaldo exportado por varios días o limpieza de caché del navegador.
- **Mitigación:**
  - Solicitar persistencia de almacenamiento cuando el navegador lo permita e invitar a instalar la PWA en la pantalla de inicio.
  - Mostrar un recordatorio discreto y claro para exportar respaldo JSON cuando pase el umbral configurado sin respaldos.
  - Facilitar la exportación en 1–2 toques a archivo JSON y CSV.
- **Contingencia:** flujo guiado de restauración desde el último archivo JSON guardado (validado antes de sobrescribir).

### R-02: Indisponibilidad o datos inválidos de la API pública de tasa BCV
- **Descripción:** El MVP consulta una API pública gratuita compatible con CORS solo al pulsar *"Actualizar tasa"*. El servicio externo podría caerse, cambiar su respuesta, bloquear CORS, mostrar caché desactualizado o devolver un valor anómalo (ej. cero, negativo o fuera de rango).
- **Indicador de disparo:** error de red, timeout, respuesta distinta al contrato esperado o variación abrupta inusual frente a la última tasa guardada.
- **Mitigación:**
  - Edición manual 100% offline como camino principal siempre disponible.
  - Validación estricta del esquema y rango numérico (rechazar valores `<= 0`, no numéricos o con variaciones extremas sin confirmación explícita).
  - Mostrar siempre fecha/hora de actualización y origen (*"BCV automática"* vs. *"Manual"*), permitiendo confirmar antes de sobrescribir la tasa activa.
- **Contingencia:** conservar intacta la última tasa válida guardada y mostrar aviso claro para carga manual.

### R-03: Errores de redondeo o distorsión histórica multimoneda
- **Descripción:** Operaciones de coma flotante imprecisas, confusión entre tasa BCV y personalizada o recálculo accidental de gastos pasados con la tasa del día distorsionan presupuestos, deudas y cierres mensuales.
- **Indicador de disparo:** diferencias entre la suma de categorías y el total del mes, o saldos de deuda que nunca llegan exactamente a `0,00`.
- **Mitigación:**
  - Definir reglas de precisión y redondeo exactas en Fase 2 (trabajando en unidades mínimas enteras o aritmética decimal controlada en Fase 3).
  - Congelar de forma inmutable la tasa y el equivalente calculado dentro de cada movimiento al momento de registrarlo.
  - Suite de pruebas unitarias intensiva cubriendo límites, conversiones ida y vuelta, tasas con múltiples decimales y separadores `,`/`.`.
- **Contingencia:** permitir corregir manualmente un movimiento erróneo dejando trazabilidad en el cálculo recalculado únicamente para ese registro y su ciclo.

### R-04: Corrupción o duplicación al restaurar respaldos JSON / migración de esquema
- **Descripción:** Un archivo JSON alterado, truncado, antiguo o importado dos veces puede sobrescribir datos válidos o duplicar gastos, cuotas y deudas.
- **Indicador de disparo:** fallo de parseo, campos faltantes, `schema_version` desconocida o colisión de identificadores.
- **Mitigación:**
  - Incluir `schema_version` y metadatos de integridad en cada respaldo.
  - Validar el archivo completo **antes** de realizar cualquier modificación en el almacenamiento local.
  - Ofrecer explícitamente dos modos: *Reemplazar todo* (con confirmación y sugerencia de descargar respaldo previo) y *Fusionar sin duplicar (por ID)*.
  - Estrategia de migraciones versionadas e idempotentes cuando el esquema evolucione.
- **Contingencia:** operación atómica/reversible que deja intactos los datos actuales si la validación o importación falla.

### R-05: Fricción de uso en teléfonos gama baja y mala conectividad
- **Descripción:** Interfaces pesadas, animaciones excesivas o formularios largos provocan lentitud, consumo innecesario de batería/datos o abandono al anotar compras rápidas en la calle.
- **Indicador de disparo:** tiempo de carga inicial lento en red móvil limitada, registro de gasto superior a 10 segundos o tamaño excesivo de recursos.
- **Mitigación:**
  - Diseño *mobile-first* ligero con énfasis en velocidad de arranque y pocos toques para registrar un gasto.
  - Definición de presupuestos cuantitativos de rendimiento y peso offline en Fase 2, verificados en Fase 5.
  - Funcionamiento offline inmediato una vez instalada/cargada.
- **Contingencia:** priorizar optimización y reducción de dependencias antes de liberar una versión si falla el presupuesto de rendimiento en CI.

### R-06: Exposición de montos en teléfono compartido
- **Descripción:** En el hogar o en espacios públicos, abrir la app podría mostrar ingresos, deudas o disponible a terceros cuando el teléfono se presta o se usa en la cola del mercado.
- **Indicador de disparo:** reporte de preocupación por privacidad al usar la app en público o con familiares (ej. niños usando el móvil).
- **Mitigación:**
  - Botón visible de **modo discreto** en la pantalla principal para ocultar/mostrar montos con un toque.
  - Cero transmisión de datos financieros a servidores externos o analítica de terceros.
  - Documentar con transparencia que el MVP no incluye bloqueo por PIN (dejándolo priorizado como mejora v1.x).
- **Contingencia:** mantener opción de ocultar montos por defecto si en pruebas UAT se detecta necesidad recurrente.

### R-07: Expectativa falsa de notificaciones en segundo plano
- **Descripción:** Las usuarias pueden asumir que Mili enviará alarmas automáticas al teléfono aunque esté cerrada, lo cual no puede garantizarse sin servidor push ni en todos los navegadores móviles (particularmente iOS/Safari).
- **Indicador de disparo:** vencimientos pasados por alto y retroalimentación negativa sobre "no me sonó la alarma".
- **Mitigación:**
  - Mostrar avisos claros de vencimientos próximos y vencidos dentro de la app al abrirla.
  - Ofrecer descarga de evento `.ics` con un toque para delegar la alarma sonora al calendario nativo del teléfono.
  - Redactar textos honestos dentro de la app explicando cómo activar la alerta en su calendario.
- **Contingencia:** evaluar notificaciones push reales únicamente si en una versión v2 se incorpora backend propio.

### R-08: Confusión o doble conteo en cuotas, abonos parciales y gastos fijos
- **Descripción:** Si la app no distingue claramente entre *compromiso pendiente* (cuota futura, gasto fijo por confirmar, saldo de deuda) y *movimiento real pagado*, la usuaria puede creer que su presupuesto está descontado dos veces o no descontado aún.
- **Indicador de disparo:** discrepancias entre lo esperado en el disponible del ciclo y la suma de movimientos listados.
- **Mitigación:**
  - Estados explícitos y lenguaje cotidiano en `es-VE`: *Por confirmar*, *Pendiente*, *Pagado*, *Abonado parcialmente*.
  - Regla única y transparente: **solo los movimientos pagados/abonados** afectan el gasto o ingreso real del ciclo; las cuotas futuras y gastos fijos pendientes aparecen aparte como *compromisos próximos*.
  - Enlace trazable entre una deuda/cuota y cada abono/pago generado.
- **Contingencia:** mostrar un desglose claro en el resumen diferenciando *"Gastado hasta hoy"* vs. *"Pendiente en este ciclo"*.

---

## 4. Riesgos Secundarios a Vigilar en Fases Siguientes
- **Accesibilidad y legibilidad en pantallas pequeñas/luz solar:** contraste adecuado, tamaños táctiles cómodos y tipografía clara (se cuantifica en Fase 2 y diseña en Fase 3).
- **Riesgo de *supply chain* en dependencias externas:** se abordará en Fase 3/4/5 auditando cualquier paquete antes de instalarlo y ejecutando escaneos de vulnerabilidades en CI.
- **Inyección de contenido al importar CSV/JSON o mostrar notas:** sanitización y escape seguro al renderizar texto y al exportar CSV (prevención de *CSV/Formula Injection*), a detallar en el modelo de amenazas STRIDE (Fase 3).
