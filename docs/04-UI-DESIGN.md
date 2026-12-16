# Diseño TodoApp
Referencia visual reconstruida a partir del dashboard aprobado en chat: [dashboard-reference.html](assets/dashboard-reference.html). No es código de producción ni captura original. Textos de ejemplo no son tareas reales.

## Identidad
SaaS productividad, oscuro, minimalista; Inter con fallback system-ui; iconografía lineal; esquinas redondeadas, espaciado consistente, transiciones suaves y reduced-motion.
| Token | Color |
|---|---|
| Fondo | #0F172A |
| Superficie | #1E293B |
| Borde/track | #334155 |
| Acento | #8B5CF6 |
| Acento claro | #A78BFA |
| Botón primario | #7C3AED |
| Texto | #F8FAFC |
| Secundario | #94A3B8 |
| Completado | #10B981 (texto #34D399) |
| Pendiente | #F59E0B (texto #FBBF24) |
| Alta/vencida | #EF4444 (texto #F87171) |

## Dashboard aprobado
Orden vertical: header TodoApp (logo, campana sin acción falsa, menú usuario/logout); «Mi espacio de trabajo» + «Organizá tus tareas y seguí tu progreso.»; tres tarjetas Total, Completadas, Pendientes con iconos y colores; progreso; «Mis tareas» y botón «+ Nueva tarea»; filtros Todas/Pendientes/Completadas y control de orden cuando corresponda; listado de tarjetas; botón al pie «Enviar resumen por email».
Header, bloque de trabajo, indicadores, progreso, encabezado de tareas, filtros y pie permanecen visibles. Solo el listado tiene scroll vertical independiente. Usar shell con altura disponible (100dvh), flex column o grid minmax(0,1fr), lista min-height:0 y overflow-y:auto. En pantallas extremadamente bajas o zoom, permitir fallback de scroll externo accesible si no caben los controles; nunca ocultar acciones. No introducir sidebar obligatorio: la maqueta aprobada no lo incluye.

### Progreso
Una sola línea: «Progreso general - 7 de 12 tareas completadas». Debajo: barra a la izquierda y «58%» a la derecha dentro del mismo contenedor, fuera del track. Barra y relleno con extremos redondeados (border-radius:999px), no puntas ni SVG estirado. Si 0%: track vacío; si 1–99%: relleno violeta y extremo derecho difuminado a transparente, no degradar toda la barra; si 100%: sólido, sin fade. No redondear a 100 mientras haya tareas pendientes (mostrar como máximo 99% hasta completar todas). Si total=0, 0%. Usar role=progressbar/aria-valuenow o semántica equivalente. Se calcula sobre todas las tareas, no filtro.
### Tarjetas
Checkbox/indicador de completado, título, descripción, prioridad baja/media/alta, vencimiento opcional, menú editar/eliminar. Completadas: check verde y título tachado; no dependa solo del color. Fechas legibles en español; vencidas solo si pendientes y fecha anterior al día local. Mantener prioridad y vencimiento accesibles también en completadas.
## Pantallas restantes (propuesta, no mockup aprobado)
Login y registro centrados, logo, labels visibles, contraseña con opción mostrar, errores claros, enlace cruzado; registro incluye confirmación. Modales crear/editar reutilizan formulario (título, descripción, prioridad, vencimiento opcional), guardar/cancelar, focus trap/restauración, Escape cuando seguro. Confirmación eliminar con nombre de tarea, acción destructiva y cancelar. Menú usuario/logout. Toasts accesibles, loading, error con reintento y vacío con CTA. No inventar pantallas adicionales.
## Responsive aprobado
Breakpoints operativos propuestos: mobile hasta 767px; tablet 768–1024px inclusive; desktop desde 1025px. Usar ancho del viewport, no detección de dispositivo.

### Mobile
- Estadísticas siempre compactas: icono y número juntos en una fila centrada, indicador (Total/Completadas/Pendientes) debajo. No cambian al expandir.
- Hamburger menu junto a «Mi espacio de trabajo»; controla exclusivamente el detalle del progreso, no es navegación. Estado inicial plegado; al expandir mostrar chevron hacia arriba. Usar botón accesible con aria-expanded, aria-controls y nombre que indique la acción. Reiniciar plegado al regresar a mobile.
- Plegado: solo relleno violeta y porcentaje, sin texto descriptivo, sin fondo gris de contenedor ni del track. Ambos fondos explícitamente #0F172A (no negro ni fondo transparente de un componente aislado); padding mínimo, no cero (referencia 2px vertical y 3px horizontal).
- Desplegado: texto «Progreso general - 7 de 12 tareas completadas», fondo #1E293B del contenedor y #334155 del track, padding normal. Transición suave de fondo, altura y espaciado, ~300ms; respetar prefers-reduced-motion. No alterar porcentaje, extremos redondeados o fade parcial.
- Conservar scroll independiente del listado; la altura disponible aumenta al plegar y se ajusta al desplegar.

### Tablet
- Estadísticas: icono encima del número a la izquierda; texto del indicador más grande, a la derecha, ocupando espacio disponible y centrado verticalmente.
- Progreso siempre con detalle visible, fondo del contenedor y track #0F172A, padding reducido. Solo se ve el relleno violeta y el porcentaje, además del texto explicativo. Sin Hamburger menu.
- Más espacio inferior dentro de las tarjetas de tareas (referencia padding-bottom 20px) y mayor separación vertical (12px). Conservar scroll independiente.

### Desktop
Mantener diseño original: icono, número e indicador apilados; progreso completo con fondos originales y sin Hamburger menu.

## Responsive y aceptación
Mobile first, sin scroll horizontal, controles de tamaño táctil, focus visible, contraste, keyboard. Verificar 360x800, 768x1024 y 1440x900; probar también límites 767/768 y 1024/1025 px, mobile plegado/desplegado por teclado y click, transición y reduced-motion, ausencia de fondo negro, estadísticas invariantes, tablet sin Hamburger menu; tarjetas con títulos largos, 0/1/12 tareas, 0/58/100%, zoom 200%, scroll independiente. En 1.2 fixtures estáticas, no implementar CRUD ni servicios.
