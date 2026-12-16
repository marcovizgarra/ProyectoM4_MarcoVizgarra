# Registro de uso crítico de IA
Este archivo registra hechos y reflexiones, no inventar revisiones, resultados ni comprensión del usuario.

## 2026-12-15 — ChatGPT / preparación
- Usuario definió el enfoque incremental: frontend con mocks, revisión y testing por etapa, luego Firebase y AWS.
- ChatGPT propuso la arquitectura por capas, separar servicios y UI, y diseñó una maqueta de dashboard. Usuario aprobó la estética y pidió encabezado fijo, scroll exclusivo del listado y barra compacta con extremos redondeados, fade parcial y sólida al completar.
- Se eligió conservar repositorio e historial y separar la reconstrucción en rama con respaldo. ChatGPT inspeccionó archivos remotos y preparó especificaciones.
- Patrón de uso: pedir pasos concretos, separar requisitos, contrastar con consigna/rúbrica, revisar antes de integrar y probar en cada etapa.
- Usuario confirmó auditoría npm, build y lint satisfactorios tras corregir dependencias; ChatGPT verificó lockfile del commit 06f9cae. Tests todavía pendientes de configurar.
- Revisión de UI: usuario aprobó mobile con estadísticas compactas fijas, hamburguesa exclusiva del progreso, barra sin fondo gris al plegar y transición al desplegar; aprobó tablet con estadísticas horizontales (icono/número apilados a la izquierda), progreso detallado sin fondo gris, mayor padding inferior de tareas y sin hamburguesa. Desktop permanece original. ChatGPT actualizó referencia HTML y especificaciones; breakpoints propuestos 768/1025 px. Pendiente prueba visual en navegador y aprobación final de la base. Antigravity aún no implementó etapas de esta reconstrucción.

## Plantilla por intervención
Fecha / herramienta / etapa:
Solicitud y contexto:
Propuesta de IA:
Decisión humana y justificación:
Código revisado y explicación propia:
Pruebas reales y errores/correcciones:
Aprendizaje y pendientes:

No incluir prompts con secretos, datos privados o material de terceros no autorizado. Resumir en README final las prácticas y decisiones realmente realizadas.
