# Auditoría técnica de la web de SD Retuerto Sport

Fecha: 26/12/2026 · Rama: `audit/web-tecnica` (sobre `main` en `b9a2d43`) · Sin desplegar.

## 1. Resumen ejecutivo

**Hay dos webs distintas, y conviene tenerlo claro antes de nada:**

| | Web pública actual | Web nueva (este repositorio) |
| --- | --- | --- |
| Dirección | `www.sdretuertosport.es` | `retuerto-sport.vercel.app` |
| Tecnología | Next.js (Pages Router) + CMS Strapi + imágenes en Cloudinary | Next.js 16 (App Router) + datos de la Federación Vizcaína |
| Código | **No está en este equipo** | `LocalIA-Soluciones-Digitales/retuerto-sport` |
| Datos deportivos | Se escriben a mano en el CMS | Se sincronizan solos cada pocas horas |

**El problema de los «partidos de noviembre de 2025» está en la web pública y no es un fallo de programación:**
el contenido deportivo del CMS se dejó de actualizar a mano. Horarios se modificó por última vez el
11/11/2025, resultados el 10/11/2025 y la clasificación el 11/11/**2024**. No se puede corregir desde aquí;
la web nueva lo resuelve de raíz porque los datos llegan solos desde la federación.

**En la web nueva**, esta auditoría ha corregido rendimiento, accesibilidad, SEO y seguridad, y en
paralelo otras sesiones de trabajo han corregido la selección de partidos, la página de familias, el diseño y
la seguridad de los procesos automáticos. El resultado conjunto, medido con Lighthouse en móvil:

| Página | Rendimiento antes → después | Accesibilidad | LCP (elemento principal en pantalla) |
| --- | --- | --- | --- |
| Inicio | 67 → **99** | 97 → **100** | 6,1 s → **1,9 s** |
| Partidos | 71 → **100** | 100 → **100** | 1,3 s → **1,2 s** (TBT 2.070 → 86 ms) |
| Ficha de equipo | 55 → **97** | 93 → **100** | 4,7 s → **2,6 s** (TBT 1.840 → 28 ms) |
| Clasificaciones | 99 → **100** | 100 → **100** | 1,1 s → **1,1 s** |

Buenas prácticas y SEO: 100 en todas ellas. Como referencia, la web pública actual obtiene 78 de rendimiento,
86 de accesibilidad, un LCP de 5,9 s y pesa 9,8 MB en la portada.

**Pendiente antes de publicar la web nueva en el dominio del club** (detalle en §10):
1. Definir la URL final (`NEXT_PUBLIC_SITE_URL`) y redirecciones desde las direcciones de la web antigua.
2. Página de privacidad y aviso legal: hay borradores sin integrar que el club tiene que completar.
3. Decisión del club sobre estadísticas individuales de menores (hoy desactivadas, ver §3).

## 2. Arquitectura detectada (web nueva)

- **Framework:** Next.js 16.4 (App Router, Turbopack), React 19, TypeScript, Tailwind 4 + CSS Modules.
- **Rutas:** `app/page.tsx` (inicio), `app/[section]/page.tsx` (partidos, equipos, clasificaciones,
  estadísticas, jugadores, comparar, familias, anuncios, club, ajustes), `app/[section]/[slug]/page.tsx`
  (ficha de equipo, jugador y anuncio), `app/calendario/[team]/route.ts` (calendario `.ics`),
  `app/club-icons/[icon]/route.ts` (iconos generados con sharp), `manifest`, `robots`, `sitemap`.
- **Backend / base de datos:** no hay servidor de datos para la web pública. Los datos son un JSON
  (`data/fvf/season.json`) generado por `npm run sync` (`lib/fvf/*`, cheerio) en una GitHub Action, que hace
  commit y provoca un nuevo despliegue en Vercel. Los anuncios son Markdown en `content/anuncios/`.
  Existen migraciones de Supabase en `supabase/` para el panel de gestión (otra línea de trabajo, sin tocar).
- **Autenticación / panel:** no en la web pública. El panel (`/gestion`, `/mi-club`) está en la rama
  `gestion-club`, sin integrar.
- **Imágenes:** `next/image` con el optimizador de Vercel; escudos de rivales en `public/escudos/*.webp`.
- **Caché:** páginas estáticas con ISR de 1 h (`revalidate = 3600`); service worker propio (`public/sw.js`)
  con red primero para páginas y caché primero para estáticos.
- **Despliegue:** Vercel desde `main`. CI (lint, tipos, tests, build) en cada pull request.
- **Modelo deportivo:** temporada → categorías → equipos → competición/grupo → partidos
  (`scheduled`, `pending`, `postponed`, `finished`), clasificaciones, goleadores y estadísticas de jugador.
  Temporada activa definida en `config/fvf.json` (`season.fvfCode = 22`, 2026/27).

## 3. Problemas confirmados

Prioridad: P0 crítico · P1 alto · P2 medio · P3 bajo. «Corregido por» indica quién lo resolvió:
esta auditoría (*auditoría*) u otra línea de trabajo ya integrada en `main` (se indica el commit).

### Datos deportivos

| ID | Prio | Descripción y evidencia | Causa raíz | Estado |
| --- | --- | --- | --- | --- |
| D1 | P1 | **Web pública:** resultados y horarios de noviembre de 2025. En el `__NEXT_DATA__` de la portada: `horarios.updatedAt = 2025-11-11`, `resultados.updatedAt = 2025-11-10`, `clasificacion.updatedAt = 2024-11-11`. | Contenido del CMS Strapi editado a mano y abandonado. La portada usa `getStaticProps`. No hay sincronización. | Fuera del alcance de este repositorio. La web nueva lo sustituye. |
| D2 | P2 | **Web pública:** la clasificación es de una temporada anterior a la de los resultados. | Igual que D1. | Fuera del alcance. |
| D3 | P2 | **Web pública:** caracteres corruptos en las noticias del CMS («SANCI�N», «opini�n»). | Codificación dañada al guardar en Strapi. | Fuera del alcance. |
| D4 | — | **Web nueva:** coherencia verificada en `season.json`: ningún partido pendiente con fecha pasada, ningún marcador en partidos sin jugar y ningún finalizado sin marcador. Último resultado: 20/12/2026. | — | Sin fallo. La selección de próximos y últimos con la hora actual la mejoró `b536858`. |

### Privacidad

| ID | Prio | Descripción | Estado |
| --- | --- | --- | --- |
| S1 | P0 | `config/fvf.json` activaba estadísticas con nombre en **todas** las categorías (benjamines incluidos, commit `9c5a522`), cuando el README exige el consentimiento de las familias. | Corregido en `main` (`b536858`): `playerStatsCategories = ["senior"]`. Además, todas las fichas de jugadores tienen `noindex` y quedan fuera de `robots.txt` y del sitemap. |

### Rendimiento (web nueva)

| ID | Prio | Descripción y evidencia | Causa raíz | Archivos | Estado |
| --- | --- | --- | --- | --- | --- |
| R1 | P1 | 42–80 layouts forzados por página al cargar (CDP, CPU ×4); «Style & Layout» de 1,7–2,4 s en Lighthouse móvil. | `Motion.scan()` alternaba `getBoundingClientRect()` y `classList.add()` en el mismo bucle (*layout thrashing*). | `components/motion.tsx` | Corregido (*auditoría*): 5 layouts por página. |
| R2 | P1 | LCP de 6,1 s en la portada móvil. El elemento LCP era la foto de cabecera: JPG de 4000 px y 638 KB en `background-image` CSS, no descubrible. | Imagen sin optimizar y sin prioridad. | `public/hero-ibarreta.webp` (nuevo) | Corregido: WebP de 1600 px y 106 KB (*auditoría*); la portada nueva lo usa con `next/image priority` (`e16a5d4`). |
| R3 | P2 | Escudo del club: PNG de 72 KB pintado a 30–42 px en todas las páginas. | `next/image` con `unoptimized`. | `components/club-mark.tsx` | Corregido (*auditoría*): unos 7 KB. |
| R4 | P1 | `/[section]` renderizado en cada visita (ƒ Dynamic); `revalidate` sin efecto; TTFB de 90–130 ms frente a 20 ms. | La página leía `searchParams`. | `app/[section]/page.tsx`, `components/url-state.tsx` | Corregido en `main` (`b536858`). |
| R5 | P1 | `/partidos`: TBT de 2.070 ms y 3.093 nodos DOM. | Se hidrataban los 134 partidos de golpe. | `components/filters.tsx` | Corregido en `main` (`b536858`): pinta por tramos. |
| R6 | P1 | Tras R4, `/partidos` montaba la lista dos veces: 642 de 847 nodos eliminados tras cargar (MutationObserver) y LCP de 4,3 s en móvil. | `<Suspense fallback={<Fixtures/>}>` + `useSearchParams`. | `app/[section]/page.tsx`, `components/url-state.tsx` | Detectado por la *auditoría*; corregido en `main` (`b9a2d43`): 0 nodos eliminados. |

### Accesibilidad (WCAG 2.2 AA)

| ID | Prio | Descripción (regla axe) | Archivos | Estado |
| --- | --- | --- | --- | --- |
| A1 | P2 | `aria-label` en `<span>` sin rol en la racha de resultados (`aria-prohibited-attr`). | `components/content.tsx`; también `home.tsx` y `team-cards.tsx` del rediseño | Corregido (*auditoría*; `home.tsx` y `team-cards.tsx` en `b9a2d43`). |
| A2 | P2 | `<dl>` con `<small>` como hijo directo (`definition-list`). | `components/content.tsx`, `app/globals.css` | Corregido (*auditoría*), con el mismo aspecto visual. |
| A3 | P2 | Nombre accesible del logo distinto del texto visible (`label-content-name-mismatch`, WCAG 2.5.3). | `components/nav.tsx` | Corregido (*auditoría*). |
| A4 | P3 | Banner de instalación anunciado como `dialog` sin ser modal ni gestionar el foco. | `components/install.tsx` | Corregido (*auditoría*). |
| A5 | P2 | Calendario de partidos con `role="grid"` sin filas ni celdas (`aria-required-children`). | `components/match-calendar.tsx` | Corregido (*auditoría*): `role="group"`. |
| A6 | P2 | Días de otro mes con contraste 2,01:1 (botones). | `components/match-calendar.module.css` | Corregido (*auditoría*): más de 4,5:1. |
| A7 | P3 | Salto de nivel de encabezado h1 → h3 en `/anuncios` y `/familias` (`heading-order`). | `app/[section]/page.tsx`, `components/families.tsx` | Corregido (*auditoría*) con un h2 visualmente oculto. |

### SEO (web nueva)

| ID | Prio | Descripción | Estado |
| --- | --- | --- | --- |
| E1 | P2 | Sin `robots.txt` ni `sitemap.xml` (devolvían la página 404). | Corregido: `robots.ts` de `913c312` combinado con el de la *auditoría*; `sitemap.ts` (*auditoría*). |
| E2 | P2 | Sin canonical, sin `og:url`, y `og:title` = «SD Retuerto Sport» en todas las páginas. | Corregido (*auditoría*): `lib/site.ts` → `pageMetadata()`. Causa: Next fusiona los metadatos de forma superficial y cada página heredaba el `openGraph` de la raíz. |
| E3 | P3 | Sin datos estructurados del club. | Corregido (*auditoría*): `SportsOrganization` con los datos ya publicados en «El club». |

### Seguridad

| ID | Prio | Descripción | Estado |
| --- | --- | --- | --- |
| X1 | P2 | Sin cabeceras de seguridad (solo HSTS) y con `X-Powered-By`. | Cabeceras en `main` (`913c312`); `poweredByHeader: false` (*auditoría*). |
| X2 | P3 | El filtro de enlaces del Markdown aceptaba `//dominio` y `/\dominio` como rutas internas. | `//` corregido en `913c312`; `/\` y tests (*auditoría*). |
| X3 | P3 | Los anuncios comparaban su fecha con el día en UTC: entre las 00:00 y la 01:00/02:00 de Madrid, un anuncio del día no aparecía y uno caducado seguía visible. | Corregido (*auditoría*), con tests de verano e invierno. |

## 4. Problemas descartados

- **Zona horaria en partidos (web nueva):** las fechas se guardan con desfase (`+01:00`/`+02:00`) y se
  formatean con `timeZone: 'Europe/Madrid'`; hay un test de verano e invierno (`tests/fvf.test.ts`).
- **Caché que conserva datos viejos (web nueva):** cada sincronización con cambios hace commit y vuelve a
  desplegar. El ISR de 1 h solo afecta a «próximos/últimos», y la web avisa si los datos tienen más de 36 h.
- **Cookies en la web pública:** con un navegador limpio no se crea **ninguna** cookie ni nada en
  localStorage. Terceros: Cloudinary (imágenes), un widget de siguetuliga.com y Vercel Speed Insights,
  que no usa cookies. El aviso «usted acepta todas las cookies» es inexacto, pero no falta un gestor de consentimiento.
- **Cookies en la web nueva:** ninguna. Solo usa localStorage para preferencias del propio usuario (equipos
  favoritos, tema, porra, aviso de instalación): no requiere banner.
- **XSS en anuncios:** el HTML incrustado y las imágenes se descartan; comprobado con tests.
- **CLS:** 0–0,03 en todas las rutas.

## 5. Pendiente de verificar

- **INP real:** no hay datos de usuarios reales (la web nueva no tiene analítica ni Speed Insights). No se
  ha inventado ninguna cifra. Las métricas de este informe son de laboratorio.
- **Comportamiento en un iPhone/Android físico:** solo se ha probado en Chromium con emulación móvil.
- **Datos completos de la temporada:** en el momento de la auditoría seguía la carga inicial: 18 equipos y
  174 partidos, pero 0 clasificaciones y 0 goleadores en `season.json`. La vista de clasificación se ha
  comprobado con su estado vacío, no con datos reales.
- **Web pública:** no se ha auditado su código (no disponible); solo su comportamiento visible.

## 6. Correcciones aplicadas

Ver `CAMBIOS_REALIZADOS.md` para el detalle por commit.

## 7. Archivos modificados

21 archivos, +208 / −29 líneas respecto a `main` (`b9a2d43`):

- Nuevos: `lib/site.ts`, `app/sitemap.ts`, `components/structured-data.tsx`, `public/hero-ibarreta.webp`,
  `tests/announcements.test.ts`.
- Modificados: `components/motion.tsx`, `components/club-mark.tsx`, `components/content.tsx`,
  `components/nav.tsx`, `components/install.tsx`, `components/match-calendar.tsx`,
  `components/match-calendar.module.css`, `components/families.tsx`, `app/globals.css` (una regla),
  `app/layout.tsx`, `app/page.tsx`, `app/[section]/page.tsx`, `app/[section]/[slug]/page.tsx`,
  `app/robots.ts`, `lib/announcements.ts`, `next.config.ts`.

## 8. Pruebas realizadas

| Prueba | Resultado |
| --- | --- |
| `npm run lint` | Sin errores |
| `npm run typecheck` | Sin errores |
| `npm test` | 27/27 (4 tests nuevos en `tests/announcements.test.ts`) |
| `npm run build` | Correcto; todas las rutas estáticas o SSG, ninguna dinámica |
| Rutas principales (HTTP) | 200 en todas; `/no-existe` → 404 |
| Móvil 375 px | Sin desbordamiento horizontal en inicio, partidos, equipo, clasificaciones, familias ni anuncio |
| Teclado | El primer Tab muestra «Saltar al contenido» con contorno de 2 px; el foco es visible en la navegación |
| Consola | Sin errores (salvo el 404 esperado de `/no-existe`) |
| Remontaje en `/partidos` | 0 nodos eliminados tras la carga (antes 642) |
| Cabeceras, robots, sitemap, canonical y JSON-LD | Verificados con `curl` sobre el build de producción |

Herramientas: Lighthouse 13.9.1, Playwright 1.63 (Chromium 1260), CDP `Performance.getMetrics`.

## 9. Rendimiento antes y después

Condiciones: build de producción local (`next start`), Lighthouse con su perfil móvil (throttling
simulado) y de escritorio. **Antes** = `e123b5b`, una ejecución. **Después** = `main b9a2d43` + esta rama,
**mediana de 3** ejecuciones en móvil. El equipo tenía otras sesiones compilando a la vez, así que el TBT
de una ejecución suelta varía mucho (por ejemplo, 32–405 ms en Partidos). Por eso se usa la mediana.

### Móvil

| Página | Perf. | Acces. | B. P. | SEO | FCP | LCP | TBT | CLS | Peso |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Inicio (antes) | 67 | 97 | 100 | 100 | 1,3 s | 6,1 s | 420 ms | 0 | 1.117 KiB |
| Inicio (después) | **99** | **100** | 100 | 100 | 1,2 s | **1,9 s** | **69 ms** | 0 | **573 KiB** |
| Partidos (antes) | 71 | 100 | 100 | 100 | 1,3 s | 1,3 s | 2.070 ms | 0 | 540 KiB |
| Partidos (después) | **100** | 100 | 100 | 100 | 1,2 s | 1,2 s | **86 ms** | 0 | 560 KiB |
| Equipo (antes) | 55 | 93 | 100 | 100 | 1,2 s | 4,7 s | 1.840 ms | 0 | 486 KiB |
| Equipo (después) | **97** | **100** | 100 | 100 | 1,2 s | **2,6 s** | **28 ms** | 0 | **446 KiB** |
| Clasificaciones (antes) | 99 | 100 | 100 | 100 | 1,1 s | 1,1 s | 110 ms | 0 | 425 KiB |
| Clasificaciones (después) | **100** | 100 | 100 | 100 | 1,1 s | 1,1 s | **32 ms** | 0 | **385 KiB** |

Resto de rutas después (móvil, una ejecución): Equipos 97, Estadísticas 100, Jugadores 100, Familias 100,
El club 96, Anuncios 100, Anuncio 100, Ajustes 100, Comparar 100. Accesibilidad 100 en todas. El SEO de
Jugadores, Ajustes y Comparar es 66 porque llevan `noindex` a propósito.

### Escritorio

| Página | Antes | Después |
| --- | --- | --- |
| Inicio | 95 | **100** |
| Partidos | 70 | **100** |
| Equipo | 100 | 100 |
| Clasificaciones | 100 | 100 |

### Métrica determinista: layouts forzados durante la carga (CDP, CPU ×4, mediana de 3)

| Página | Antes | Después |
| --- | --- | --- |
| Inicio | 42 | **5** |
| Partidos | 80 | **5** |
| Equipo | 50 | **5** |
| Clasificaciones | 5 | 5 |

### Web pública actual (referencia, una ejecución)

Móvil: rendimiento 78, accesibilidad 86, buenas prácticas 96, SEO 100, LCP 5,9 s, 9.817 KiB.
Escritorio: 77 / 86 / 96 / 100, LCP 4,7 s.

**Atribución honesta:** la mejora es conjunta. R1–R3, A1–A7, E1–E3 y X2–X3 son de esta rama; R4–R6
(TBT de Partidos y caché de secciones) y la portada nueva vienen de `b536858`, `e16a5d4` y `b9a2d43`.

## 10. Riesgos pendientes

1. **Cambio de dominio sin redirecciones (P1).** Si `sdretuertosport.es` pasa a la web nueva, las URL
   antiguas indexadas devuelven 404: `/horarios`, `/resultados`, `/noticias`, `/noticias/<id>`,
   `/contacto`, `/instalaciones`, `/historia`, `/senior-a`, `/senior-b`, `/veteranos`,
   `/politica-privacidad` y `/terminos-condiciones` (comprobado). Hay que definir redirecciones 301 en
   `next.config.ts` (`redirects()`). La correspondencia de equipos (por ejemplo, `senior-b`) y de noticias es una decisión del club.
2. **`NEXT_PUBLIC_SITE_URL` (P1).** Sin ella, canonical, Open Graph, sitemap y JSON-LD apuntan a
   `retuerto-sport.vercel.app`. Configurarla en Vercel al conectar el dominio.
3. **Aviso legal y política de privacidad (P1).** No están en `main`. Existen borradores de `/aviso-legal` y
   `/privacidad`, sin commitear, en el árbol principal (`repos/localia-retuerto-sport`, trabajo de otra sesión),
   con datos marcados «PENDIENTE DE CONFIRMAR». Aunque la web no use cookies, publica datos de contacto y nombres
   de jugadores sénior: necesita un responsable y una base legal (LSSI y RGPD). El club debe completar y validar ese texto.
4. **Federación (P2).** El README ya lo advierte: conviene confirmar con la FVF que este uso de sus datos públicos les parece bien.
5. **Dependencias (P3).** `npm audit --omit=dev`: 9 avisos (8 altos), todos a través de `cheerio`
   (parse5, domutils, css-select…). Solo se usa en el script de sincronización (GitHub Action), no en la
   web. Para corregirlos haría falta una versión de cheerio con parse5 ≥ 8.1.1. `npm audit fix --force`
   propone bajar a cheerio 0.22: **no aplicarlo**.
6. **CSP con `'unsafe-inline'` (P3).** Es la opción documentada de Next para páginas estáticas sin nonces.
7. **Remontaje con parámetros en la URL (P3).** `/partidos?estado=resultados…` vuelve a montar la lista al
   aplicar el filtro (641 nodos). Solo ocurre en enlaces con parámetros; aceptable.

## 11. Recomendaciones futuras

- Añadir **Vercel Speed Insights** (o similar sin cookies) para tener INP y LCP reales de los móviles de las familias.
- Hacer los enlaces de texto de las filas de partidos y del pie de página de al menos 44 px de alto para que
  sean más cómodos con el dedo. Hoy miden 18–21 px y cumplen AA por la excepción de espaciado, pero no son cómodos.
- `app/globals.css` pesa unos 90 KB tras varios rediseños; Lighthouse estima 11–14 KiB sin usar por página.
  Conviene limpiarlo cuando el diseño se estabilice, no durante el rediseño.
- Crear un test de humo de rutas con Playwright en CI (estado 200, sin errores de consola y sin desbordamiento a 375 px).
- Mientras siga activa la web antigua: actualizar o retirar los bloques de resultados, horarios y
  clasificación del CMS, y corregir el texto del aviso de cookies.

## 12. Cómo verificar los cambios

```bash
cd retuerto-audit-wt            # o el clon del repositorio en la rama audit/web-tecnica
npm ci
npm run lint && npm run typecheck && npm test && npm run build
npx next start -p 3100
```

- `curl -sI http://localhost:3100/`: cabeceras CSP, X-Frame-Options, etc., y ningún `X-Powered-By`.
- `curl http://localhost:3100/robots.txt` y `/sitemap.xml`.
- `curl -s http://localhost:3100/partidos | grep canonical` → `<link rel="canonical" …/partidos">`.
- Lighthouse móvil: `npx lighthouse http://localhost:3100/ --quiet --chrome-flags="--headless=new"`.
  Ejecutarlo tres veces y quedarse con la mediana.
- Accesibilidad: en Chrome DevTools → Lighthouse → Accessibility. También navegar con Tab desde el inicio.
