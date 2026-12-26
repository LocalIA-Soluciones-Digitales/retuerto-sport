# Mejoras implementadas · SD Retuerto Sport

Rama `audit/ux-datos` (worktree `repos/retuerto-uxdatos-wt`), creada desde `e123b5b`, rebasada sobre `origin/main` y subida a `main` con autorización. No se ha tocado el árbol de trabajo principal, donde otras sesiones están trabajando.

## Cambios

| Id | Qué | Archivos |
| --- | --- | --- |
| UX-01 / D-02 | El estado de cada partido se recalcula con la hora actual. Ningún partido pasado aparece como «próximo»; los jugados sin marcador se muestran como «Sin resultado» | `lib/schedule.ts`, `lib/club.ts`, `lib/insights.ts`, `components/filters.tsx`, `app/[section]/[slug]/page.tsx` |
| UX-02 | «Pendiente» se divide en «Fecha por fijar» y «Sin resultado» | `components/content.tsx`, `components/match-tile.tsx` |
| D-01 | El parser de la ficha de equipo ya no toma la fecha por el nombre del rival; «Rival por confirmar» si falta | `lib/fvf/parsers.ts`, `lib/fvf/sync.ts` |
| D-04 | Orden cronológico por instante real (no por texto) | `lib/schedule.ts` (`byDate`) y sus usos |
| UX-03 | Selector «¿Cuándo juega tu equipo?» en portada y en Familias (sin JS cae a la agenda filtrada) | `components/team-jump.tsx`, `app/page.tsx` |
| UX-03 | Filtros de `/partidos` en la URL (`estado`, `equipo`, `categoria`, `campo`), compartibles | `components/filters.tsx`, `components/url-state.tsx` |
| UX-04 | Nueva página `/familias`, enlazada en «Más», pie y contacto de `/club` | `components/families.tsx`, `components/families.module.css`, `app/[section]/page.tsx`, `components/nav.tsx`, `app/layout.tsx`, `components/club-info.tsx` |
| UX-05 | Clasificaciones vacías: explicación y alternativas | `components/filters.tsx` |
| UX-06 | Sin desbordamiento a 320 px en `/club` y `/estadisticas` | `components/club-info.module.css`, `app/globals.css` (1 línea) |
| UX-07 | Estados vacíos: portada sin agenda, `/anuncios` vacío, filtros sin resultados | `app/page.tsx`, `app/[section]/page.tsx`, `components/filters.tsx` |
| UX-08 | `/partidos` por tandas de 24 con «Ver más» | `components/filters.tsx`, `components/fixtures.module.css` |
| UX-08 | Secciones estáticas: la URL se lee en el cliente dentro de `<Suspense>` | `components/url-state.tsx`, `app/[section]/page.tsx` |
| — | Datos de contacto del club en una sola constante (`clubContact`) reutilizada | `components/club-info.tsx` |
| D-06 | Estadísticas individuales solo de categoría sénior (autorizado el 26/12/2026): no se publican nombres de menores | `config/fvf.json` |

Nuevos: `components/team-jump.tsx`, `components/families.tsx`, `components/families.module.css`, `components/url-state.tsx`, `tests/schedule.test.ts` y los cuatro informes.

No se ha modificado: ningún dato de `data/fvf/`, ni permisos, ni el workflow de sincronización, ni APIs (la única ruta de datos, `/calendario/<equipo>.ics`, no cambia).

## Validación (ejecutada el 26/12/2026)

| Prueba | Resultado |
| --- | --- |
| `npm run lint` | ✅ sin errores |
| `npm run typecheck` | ✅ sin errores |
| `npm test` (`tests/fvf.test.ts` + nuevo `tests/schedule.test.ts`) | ✅ 22/22 (15 existentes + 7 nuevos). `tests/gestion-db.test.ts` no existe en esta rama (es del trabajo sin confirmar de otra sesión) |
| `npm run build` | ✅ 56 páginas. `/[section]` pasa de `ƒ Dynamic` a `● SSG` con regeneración de 1 h |
| Recorridos con Playwright (Chromium, 375 px, build de producción) | ✅ 13/13: portada → ficha en 2 acciones; ficha con próximo partido o mensaje; Familias con 18 equipos; filtros en la URL; filtro por equipo correcto; modo resultados en la URL; enlace compartido abre resultados del Cadete A; tarjetas de resultados siempre V/E/D o «Sin resultado»; 24 tarjetas + «Ver más»; clasificaciones con salida; menú móvil → Familias; `/comparar?j=` carga; 0 errores de consola |
| Responsive: 11 páginas × 6 anchos (320–1440) | ✅ 0 desbordamientos horizontales (antes: 2 a 320 px); 1 `h1` por página |
| Revisión visual (capturas a 375 px de portada, Familias y Clasificaciones) | ✅ coherente con la identidad del club |

### Antes / después medido

| Métrica | Antes | Después | Cómo |
| --- | --- | --- | --- |
| Elementos DOM en `/partidos` al cargar (375 px) | 1.991 (lista completa, como antes) | 866 | Playwright, mismo build, desplegando todas las tandas para el «antes» |
| Render de `/partidos`, `/equipos`, `/club`… | Dinámico en cada visita | Estático, regenerado cada hora | Salida de `next build` |
| Pasos para ver el próximo partido de un equipo desde portada | 3–4 | 2 | Recorrido Playwright |
| Desbordamientos a 320 px | 2 páginas | 0 | Script Playwright |

**No medido:** LCP, INP, CLS ni TBT. No afirmo mejoras en esas métricas: hay que repetir Lighthouse (la otra sesión midió 2.070 ms de TBT en `/partidos` antes del cambio).

### Qué no prueban los tests

- El ciclo real con la federación (sincronización): no se ha ejecutado para no consumir peticiones ni provocar bloqueos.
- Lectores de pantalla y teclado: no se han probado a mano en esta rama (los asume la auditoría de accesibilidad).
