# Auditoría UI/UX · SD Retuerto Sport

Fecha: 26/12/2026 · Rama: `audit/ux-datos` (desde `e123b5b`) · Alcance de este informe: recorridos de usuario, navegación, diseño visual, responsive, los cinco hallazgos externos e identidad. Accesibilidad WCAG 2.2, rendimiento, SEO y seguridad los audita en paralelo otra sesión (rama `audit/web-tecnica`); aquí solo se citan cuando afectan a lo anterior.

## 1. Resumen ejecutivo

- **Hay dos webs distintas.** La pública actual, `www.sdretuertosport.es`, es otro proyecto (Next.js Pages Router + CMS Strapi v4 + Cloudinary) cuyo código no está en este equipo. La de este repositorio (`localia-retuerto-sport`) es la web nueva que la sustituiría, hoy desplegada en Vercel, y obtiene los datos deportivos automáticamente de la Federación Vizcaína de Fútbol (FVF).
- **El hallazgo 1 (partidos de noviembre de 2025) es real, pero está en la web pública actual y su causa es de origen, no de código**: en Strapi, el documento `horarios` se modificó por última vez el 11/11/2025, `resultados` el 10/11/2025 y `clasificacion` el 11/11/2024. Se introducían a mano y se dejaron de actualizar. No se puede corregir desde este repositorio.
- **La web nueva tenía el mismo riesgo por otra vía, y estaba sin cubrir**: el estado de cada partido se calculaba al sincronizar y se quedaba congelado. Si la sincronización se retrasa (lleva 2 fallos seguidos por el límite de peticiones de la federación), partidos ya jugados aparecían como «próximos» en `/partidos` y en la ficha de equipo. **Corregido** y cubierto con tests.
- Los recorridos de familias eran largos: para saber cuándo juega un equipo hacía falta pasar por un listado de 18 equipos o por dos desplegables. **Ahora son 2 acciones desde la portada**, y hay una página **Familias** que reúne equipos, próximos partidos, calendario, contactos y protección del menor.
- **Privacidad (P0, corregido con autorización):** la configuración iba a publicar estadísticas individuales con nombre de **todas** las categorías, menores incluidos. Ahora solo las del primer equipo y el aficionado B (categoría sénior).

## 2. Arquitectura encontrada

| Elemento | Hallazgo |
| --- | --- |
| Framework | Next.js 16.2 (App Router), React 19.2, TypeScript 5.9 |
| Estilos | Tailwind 4 (apenas usado) + `app/globals.css` (≈1.100 líneas) + CSS Modules por componente. Tokens de marca en `:root` (`--brand-*`) |
| Rutas | `app/page.tsx` (portada), `app/[section]/page.tsx` (10 secciones por un diccionario `pages`), `app/[section]/[slug]/page.tsx` (equipo, jugador, anuncio), `app/calendario/[team]/route.ts` (.ics), `app/club-icons`, `manifest.ts` |
| Datos deportivos | JSON versionado `data/fvf/season.json`, generado por `scripts/sync-fvf.ts` (cliente `lib/fvf/client.ts`, parsers con cheerio, `lib/fvf/sync.ts`). GitHub Actions lo ejecuta cada 1–3 h y hace commit; Vercel redespliega |
| Proveedor | `lib/club.ts`: federación → si no hay datos, `lib/demo.ts` (datos ficticios con aviso visible) |
| Noticias | `content/anuncios/*.md` con cabecera YAML (fecha, fijado, caducidad, borrador). Sin panel: se editan en GitHub |
| Base de datos / ORM / Auth | **No en `HEAD`.** En el árbol principal, sin confirmar, otra sesión está añadiendo Supabase (migraciones, `/gestion`, `/mi-club`). No auditado aquí |
| Temporadas | Una sola, en `config/fvf.json` (`season.fvfCode = 22` → 2026/27). Cambiar de temporada reinicia el estado |
| PWA | `public/sw.js` (network-first para páginas), instalable |
| Despliegue | Vercel + Actions (`ci.yml`: lint, tipos, tests, build; `sync-fvf.yml`) |
| Comandos | `npm run dev/build/start/lint/typecheck/test`, `npm run sync` |
| Tests | `node:test` con `tsx`, HTML real de la federación en `tests/fixtures` |
| Analítica | Ninguna (ver AUDITORIA_DATOS.md §5) |

## 3. Inventario de páginas

`/` · `/partidos` · `/equipos` · `/equipos/<slug>` (18) · `/clasificaciones` · `/estadisticas` · `/jugadores`, `/jugadores/<id>` · `/comparar` · `/anuncios`, `/anuncios/<slug>` · `/club` · `/ajustes` · **`/familias` (nueva)** · `/calendario/<equipo>.ics`.

## 4. Problemas confirmados

Severidad: P0 crítico · P1 importante · P2 relevante · P3 opcional. Estado: ✅ corregido en esta rama · ⏸ pendiente.

### UX-01 · P1 · ✅ Partidos ya jugados mostrados como «próximos»
- **Dónde:** `/partidos` (modo Próximos), ficha de equipo («Próximo partido» y «Calendario»).
- **Evidencia:** `components/filters.tsx` filtraba `status !== 'finished'`; la ficha tomaba `pending[0]`. `lib/fvf/sync.ts → statusFor()` calcula el estado con la hora de la sincronización. Además, un partido jugado sin marcador publicado recibe `pending`, que la ficha también trataba como «por jugar».
- **Impacto:** una familia ve como próximo un partido que ya se jugó. Es justo el síntoma del hallazgo 1.
- **Causa:** error de consulta/presentación (estado congelado en el JSON).
- **Solución:** `lib/schedule.ts` recalcula el estado con la hora actual (`liveStatus`, `isUpcoming`, `awaitingResult`) y `lib/club.ts` lo aplica en cada render. Las vistas separan «por jugar», «sin fecha» y «sin resultado publicado». No se inventa ningún marcador.
- **Archivos:** `lib/schedule.ts`, `lib/club.ts`, `lib/insights.ts`, `components/filters.tsx`, `app/[section]/[slug]/page.tsx`.
- **Verificación:** `tests/schedule.test.ts` (5 casos) y recorrido Playwright.

### UX-02 · P1 · ✅ «Pendiente» era ambiguo
- `statusNames.pending = 'Pendiente'` se usaba tanto para «sin fecha» como para «jugado, sin resultado». Ahora: «Fecha por fijar» / «Sin resultado» (`components/content.tsx`, `components/match-tile.tsx`).

### UX-03 · P1 · ✅ Recorrido 1 largo («¿cuándo juega mi hijo?»)
- **Antes:** Portada → Equipos (18 fichas en 6 categorías) → ficha; o Partidos → 2 desplegables. Sin forma de guardar «la agenda de mi equipo».
- **Ahora:** selector «¿Cuándo juega tu equipo?» al inicio de la banda «Próximos partidos» de la portada (equipos agrupados por categoría) → ficha. Funciona sin JavaScript (cae a `/partidos?equipo=…`). Los filtros de `/partidos` se reflejan en la URL (`?equipo=`, `?categoria=`, `?estado=resultados`, `?campo=casa|fuera`), así que la agenda filtrada se puede compartir por WhatsApp o guardar.
- **Archivos:** `components/team-jump.tsx`, `components/url-state.tsx`, `components/filters.tsx`, `app/page.tsx`.

### UX-04 · P1 · ✅ No había un sitio para familias (hallazgo 4)
- `/familias`: buscador de equipo, tres pasos (encontrar equipo, añadir al calendario, favorito/instalar), los 18 equipos por categoría con su próximo partido, enlace a su agenda y a su .ics, contacto por área (federado/escolar, horario), protección del menor y cómo llegar a Ibarreta. Enlazada desde «Más», el pie y la sección de contacto de `/club`.
- **Solo información ya publicada** (federación y sdretuertosport.es). No se han inventado requisitos de inscripción, cuotas, normativa ni horarios de entrenamiento: se remite al contacto. No se publica ningún dato personal nuevo (los teléfonos son los de área que ya figuraban en `/club`).

### UX-05 · P2 · ✅ Clasificaciones: callejón sin salida (recorrido 3)
- Hoy hay **0 clasificaciones** sincronizadas (carga inicial en curso). La página solo decía «Todavía no hay clasificaciones sincronizadas». Ahora explica por qué y ofrece la web de la federación y los resultados por equipo.

### UX-06 · P2 · ✅ Desbordamiento horizontal a 320 px
- `/club` (350 px: el correo largo ensanchaba la rejilla de contacto) y `/estadisticas` (338 px: cabecera de sección con enlace «Comparar jugadores» sin salto de línea). Corregido en `club-info.module.css` y `.section-heading` (`flex-wrap`).

### UX-07 · P2 · ✅ Estados vacíos sin mensaje
- Portada sin partidos próximos (la banda quedaba vacía), `/anuncios` sin anuncios, `/partidos` sin próximos/resultados para un filtro. Ahora tienen mensaje y, cuando aplica, la explicación de que la federación publica horarios a mitad de semana.

### UX-08 · P2 · ✅ `/partidos` pesado en móvil
- Pintaba hasta 150 tarjetas de golpe. Ahora tandas de 24 con «Ver más partidos (N más)». Medido en local a 375 px: **1.991 → 866 elementos DOM** en la carga inicial (−56 %). No he medido TBT/INP con Lighthouse; la otra sesión midió 2.070 ms de TBT antes del cambio y debe repetir la medición.
- Las secciones eran dinámicas (`ƒ`) porque la página leía `searchParams`; ahora la URL se lee en el cliente dentro de `<Suspense>` y el build las marca como estáticas con regeneración horaria (`●`, 1 h).

### UX-09 · P3 · ⏸ Objetivos táctiles < 24 px
- Enlaces del pie, «Ver en la agenda» y similares (WCAG 2.5.8). Corregido solo en lo nuevo (`/familias`, 44 px). El resto queda para la auditoría de accesibilidad.

### UX-10 · P3 · ⏸ Iconos repetidos en el menú
- «Equipos» y «Jugadores» usan el mismo icono (camiseta), «Inicio» y «El club» el mismo (casa). Solo visible en escritorio/«Más». Cambio menor; no aplicado para no chocar con la edición en curso de `nav.tsx` en el árbol principal.

### UX-11 · P2 · ⏸ El selector de equipo queda bajo la portada en móvil
- A 375 px la cabecera de portada ocupa toda la primera pantalla; el selector aparece tras el primer scroll. Valorar reducir la altura del hero en móvil o subir el selector (decisión de diseño; afecta al bloque que está rediseñando otra sesión).

## 5. Recorridos

| # | Recorrido | Antes | Ahora | Pendiente |
| --- | --- | --- | --- | --- |
| 1 | Madre: ¿cuándo juega su hijo? | 3–4 pasos, sin enlace guardable; riesgo de ver un partido pasado como próximo | 2 acciones desde portada; `/familias`; agenda con URL compartible; .ics; favoritos | — |
| 2 | Aficionado: último resultado del Senior A | Portada (bloque Primer equipo) o `/equipos/primer-equipo`: correcto | Igual; «Resultados» ordenado por instante real | — |
| 3 | Jugador: clasificación | Mensaje seco sin salida | Explicación + federación + resultados por equipo | Depende de que la sincronización complete la carga (AUDITORIA_DATOS D-03) |
| 4 | Familia: requisitos de inscripción | No existían en ninguna de las dos webs | `/familias` → contacto por área y anuncios | **El club debe aportar el contenido** (PENDIENTES) |
| 5 | Entrenador: información de su equipo | Ficha completa (partidos, resultados, calendario, clasificación, plantilla si procede) | Igual + «Sin resultado publicado» separado | Convocatorias/datos privados: zona `/gestion` en construcción por otra sesión |
| 6 | Administrador: actualizar resultados | Automático desde la federación; no hay corrección manual | Igual | Ver PENDIENTES P-05: no recomiendo edición manual sin política de fuente |

## 6. Hallazgos externos

| Hallazgo | ¿Confirmado? | Dónde | Resultado |
| --- | --- | --- | --- |
| 1 Información deportiva antigua | **Sí, en sdretuertosport.es**; no en la web nueva | Strapi: `horarios` 11/11/2025, `resultados` 10/11/2025, `clasificacion` 11/11/2024 (`__NEXT_DATA__` de la portada, verificado el 26/12/2026) | Error de origen (contenido manual abandonado). En la web nueva se corrige el riesgo equivalente (UX-01) |
| 2 Demasiadas categorías | Parcial: 18 equipos en 6 categorías | `/partidos`, `/equipos` | Ya existían filtros reales (categoría, equipo, campo, fecha). Añadido: URL compartible, selector directo, tandas. **No se añade selector de temporada**: solo hay una en los datos y sería decorativo |
| 3 Noticias antiguas | Sí en sdretuertosport.es (la última, 03/12/2025; 15 en la página 1, desde 2023) | Strapi | La web nueva tiene 1 anuncio. Las noticias antiguas no se han migrado y su texto tiene la codificación dañada en origen (U+FFFD: «SANCI�N»). Decisión en PENDIENTES |
| 4 Experiencia de familias | Sí | — | `/familias` (UX-04) |
| 5 Identidad del club | — | `/club`, portada | La web nueva ya transmite historia (1923, ascensos, centenario), colores rojiblancos y escudo. Se mantiene sin añadir identidad nueva; la página de familias usa los mismos tokens |

## 7. Diseño visual (resumen)

- Tipografía Barlow Condensed (titulares) + Inter; jerarquía clara; tokens de marca coherentes (`--brand-action #bb1037`, tinta `#210d17`). Correcto y reconocible.
- Tarjetas de partido claras (equipo, categoría por color, escudos, marcador, campo, insignia de resultado).
- Riesgo de coherencia: conviven estilos antiguos (radios de 14 px en `globals.css`) y los nuevos «sin cajas» sobreescritos más abajo en el mismo fichero (p. ej. `select` definido dos veces). Recomiendo consolidar `globals.css` cuando se estabilice el rediseño en curso (P3).

## 8. Responsive (medido con Playwright, Chromium)

Páginas: `/`, `/partidos`, `/equipos`, `/equipos/primer-equipo`, `/clasificaciones`, `/familias`, `/club`, `/anuncios`, `/estadisticas`, `/jugadores`, `/ajustes` a 320, 375, 390, 768, 1024 y 1440 px.

- Antes: desbordamiento horizontal en `/club` y `/estadisticas` a 320 px. **Después: ninguno en ninguna combinación.**
- Una sola `h1` por página en todas.
- Tablas en contenedores con desplazamiento propio (`.table-wrap`), correcto.
- Barra de navegación inferior fija en móvil (Inicio, Partidos, Equipos, Tablas, Más): correcta.

## 9. Riesgos

- Conflictos de fusión con el trabajo en curso del árbol principal (rutas movidas a `app/(web)/`, `nav.tsx`, `layout.tsx`). Git debería seguir los renombrados; revisar `app/(web)/page.tsx` y `app/(web)/[section]/page.tsx` al fusionar.
- El estado se recalcula al regenerar la página (como mucho cada hora). Un partido puede verse como «en juego» hasta 3 h después de empezar más ese margen; es intencionado.
