# Registro de uso crítico de IA
Este archivo registra hechos y reflexiones, no inventar revisiones, resultados ni comprensión del usuario.

## 2026-12-15 — ChatGPT / preparación
- Usuario definió el enfoque incremental: frontend con mocks, revisión y testing por etapa, luego Firebase y AWS.
- El usuario indicó que tenía en mente una arquitectura basada en la separación de responsabilidades (páginas, componentes, rutas, hooks, servicios y tipos). ChatGPT concretó esa intención en una estructura técnica y diseñó una maqueta de dashboard. Usuario aprobó la estética y pidió encabezado fijo, scroll exclusivo del listado y barra compacta con extremos redondeados, fade parcial y sólida al completar.
- ChatGPT preparó las especificaciones y la documentación de la base técnica en una rama de trabajo.
- Patrón de uso: pedir pasos concretos, separar requisitos, contrastar con consigna/rúbrica, revisar antes de integrar y probar en cada etapa.
- Usuario confirmó auditoría npm, build y lint satisfactorios tras corregir dependencias; ChatGPT verificó lockfile del commit 06f9cae. Tests todavía pendientes de configurar.
- Revisión de UI: usuario aprobó mobile con estadísticas compactas fijas, Hamburger menu exclusivo del progreso, barra sin fondo gris al plegar y transición al desplegar; aprobó tablet con estadísticas horizontales (icono/número apilados a la izquierda), progreso detallado sin fondo gris, mayor padding inferior de tareas y sin Hamburger menu. Desktop permanece original. ChatGPT actualizó referencia HTML y especificaciones; breakpoints propuestos 768/1025 px. El usuario confirmó la revisión visual del HTML en el navegador y aprobó el diseño. Antigravity aún no implementó etapas del proyecto. Pendiente aprobación final de la base.

- Revisión documental del usuario: reordenar el roadmap después de arquitectura, precisar los casos de testing y la descripción de la separación de responsabilidades, y unificar el término Hamburger menu. ChatGPT aplicó las correcciones.

## Plantilla por intervención
Fecha / herramienta / etapa:
Solicitud y contexto:
Propuesta de IA:
Decisión humana y justificación:
Código revisado y explicación propia:
Pruebas reales y errores/correcciones:
Aprendizaje y pendientes:

No incluir prompts con secretos, datos privados o material de terceros no autorizado. Resumir en README final las prácticas y decisiones realmente realizadas.
