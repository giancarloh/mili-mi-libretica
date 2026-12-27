# Post-Mortem: [Título corto del incidente]

- **Fecha:** YYYY-MM-DD
- **Severidad:** [Crítica / Alta / Media / Baja]
- **Duración:** [Inicio UTC – Fin UTC]
- **Autores:** [Sin culpables — enfoque *blameless*]

## 1. Resumen e Impacto
Describe qué experimentaron las usuarias (ej. fallo de primera carga, error de actualización de tasa, regresión en migración de esquema) y cuántos usuarios/dispositivos se vieron afectados.

## 2. Línea de Tiempo (UTC)
- `HH:MM` — Evento / detección
- `HH:MM` — Diagnóstico
- `HH:MM` — Mitigación / rollback aplicado
- `HH:MM` — Confirmación de recuperación

## 3. Causa Raíz (5 Porqués)
1. **¿Por qué ocurrió?**
2. **¿Por qué?**
3. **¿Por qué?**
4. **¿Por qué?**
5. **¿Por qué?**

## 4. Resolución Inmediata
Qué acción restauró el servicio (ej. rollback en Cloudflare Pages al despliegue `<ID>`).

## 5. Acciones Preventivas (Tickets / Backlog)
- [ ] Acción técnica o prueba de regresión automatizada (responsable / fecha objetivo)
- [ ] Mejora de alerta o runbook
