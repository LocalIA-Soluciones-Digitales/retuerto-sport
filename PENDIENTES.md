# Pendientes y decisiones · SD Retuerto Sport

## Requieren autorización

| Id | Prioridad | Decisión | Recomendación |
| --- | --- | --- | --- |
| P-01 | ✅ Resuelto (autorizado el 26/12/2026) | `playerStatsCategories` vuelve a `["senior"]`: no se publican nombres de menores (AUDITORIA_DATOS D-06) | Para reactivarlo en la cantera: consentimiento de las familias por escrito, revisión con el Delegado de Protección al Menor y valorar iniciales o dorsal y `noindex` en `/jugadores` |
| P-02 | ✅ Autorizado | Subir `audit/ux-datos` a `main` | Hecho. Quien tenga trabajo sin confirmar en el árbol principal (rutas en `app/(web)/`, Supabase) debe integrarlo sobre este `main` |
| P-03 | P1 | Noticias de la web pública (Strapi, 2023–2025): ¿migrar o no? Tienen la codificación dañada en origen | Migrar solo las de valor histórico (centenario, comunicados), corrigiendo el texto a mano y conservando la fecha original. No migrar en bloque |
| P-04 | P1 | Retirar o redirigir el contenido deportivo de sdretuertosport.es (horarios y resultados de noviembre de 2025, clasificación de 2024) | Mientras conviva con la web nueva: ocultar esos bloques o enlazar a la nueva. No se puede hacer desde este repositorio |
| P-05 | P2 | Corrección manual de resultados (recorrido 6) | No añadirla de momento: la federación es la fuente oficial. Si se añade en `/gestion`, que quede marcada como «provisional», con autor y fecha, y que la federación prevalezca al sincronizar |
| P-06 | P2 | Analítica (AUDITORIA_DATOS §5) | Herramienta sin cookies y los eventos propuestos; decidir quién la consulta |

## Contenido que debe aportar el club (no se ha inventado)

- Requisitos, plazos y cuotas de inscripción (recorrido 4).
- Horarios y campos de entrenamiento por equipo.
- Normativa interna y protocolo de protección del menor (y si se publica el contacto directo del Delegado).
- Equipos escolares no federados (prebenjamines), que no aparecen en la federación.

## Técnicos (seguros, no aplicados por estar en ficheros de otras sesiones)

| Id | Prioridad | Qué | Dónde |
| --- | --- | --- | --- |
| T-01 | P3 | «Hoy» de los anuncios en hora de Madrid (D-05) | `lib/announcements.ts` |
| T-02 | P3 | Objetivos táctiles < 24 px (pie, «Ver en la agenda»…) | `app/globals.css` |
| T-03 | P3 | Iconos repetidos en el menú (Equipos/Jugadores, Inicio/El club) | `components/nav.tsx` |
| T-04 | P2 | Reducir la altura del hero en móvil para que el selector de equipo se vea sin desplazar | `app/page.tsx` y estilos de portada |
| T-05 | P3 | Consolidar reglas duplicadas en `globals.css` (`select`, `.button`, radios) | `app/globals.css` |
| T-06 | P2 | Medir LCP/INP/CLS con Lighthouse y datos reales tras fusionar | — |

## Vigilar

- La carga inicial de la sincronización (D-03): 14 equipos sin grupo y 0 clasificaciones. Si `npm run sync -- --check` no mejora en 48 h, revisar el bloqueo de la federación.
- El partido `infantil-honor-j4` seguirá mostrando «14-11-2026» como rival hasta que se vuelva a descargar la ficha de ese equipo (≤ 7 días).
