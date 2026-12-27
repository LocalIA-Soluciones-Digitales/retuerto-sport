# Retuerto Sport · web de gestión del club

Web del **SD Retuerto Sport** (Barakaldo) desarrollada por Localia. Muestra los anuncios del club y, para **todos los equipos de la cantera** —del primer equipo a los benjamines—, la agenda de partidos, resultados, clasificaciones y estadísticas por equipo y por jugador.

Los datos deportivos se obtienen automáticamente de la web pública de la **Federación Vizcaína de Fútbol** (plataforma NFG en `fvf-bff.eus`). Los anuncios los escribe el club en Markdown.

Parte de la base [`sd-retuerto-sport`](https://github.com/andonifernandezia-cyber/sd-retuerto-sport) (Next.js App Router, TypeScript, Tailwind, PWA instalable). Se ha retirado la demo de reservas de fisioterapia.

## Desarrollo

Requiere Node.js 22 o superior.

```bash
npm ci
npm run dev        # http://localhost:3000
npm test           # parsers y cálculo de estadísticas, con HTML real de la federación
npm run lint && npm run typecheck && npm run build
```

Sin datos sincronizados la web muestra datos de demostración y un aviso.

## Secciones

| Ruta | Contenido |
| --- | --- |
| `/` | Anuncios destacados, tus equipos favoritos, resumen del primer equipo, partidos de la semana, últimos resultados y la cantera |
| `/anuncios` | Comunicados del club (`content/anuncios/*.md`) |
| `/partidos` | Agenda y resultados de todos los equipos, filtrable por categoría, equipo y casa/fuera (`?estado=resultados&equipo=<slug>`) |
| `/equipos`, `/equipos/<slug>` | Cantera por categorías; ficha con cifras, calendario, resultados, plantilla (líderes, jugadores, goles por tramo), clasificación y goleadores del grupo |
| `/jugadores`, `/jugadores/<id>` | Buscador de jugadores por nombre y categoría; ficha con partidos, minutos, goles, cada cuánto marca, tarjetas y partido a partido |
| `/comparar?j=<id>,<id>` | Comparador de hasta 3 jugadores, de cualquier equipo |
| `/clasificaciones` | Tabla de cada competición, con racha |
| `/estadisticas` | El club en cifras, rendimiento por equipo y rankings de jugadores (goles, minutos, partidos, titularidades, goles/90, tarjetas) por categoría |
| `/club`, `/ajustes` | Información institucional; instalar como app, favoritos y tema |
| `/mi-club` | Portal de familias: citas con fisio, lotería, pagos, tienda, eventos, avisos (requiere acceso) |
| `/gestion` | Panel del club por perfiles: contabilidad, cobros, fisio, lotería, equipos, instalaciones… (requiere acceso) |

La gestión del club y el portal de familias (Supabase, roles, pagos, puesta en marcha y prueba en local con
`npm run dev:local`) se explican en [docs/GESTION.md](docs/GESTION.md).

### App en el móvil

La web es una PWA: en Android (Chrome) aparece un aviso con el botón **Instalar**; en iPhone (Safari) el aviso explica *Compartir → Añadir a pantalla de inicio*. En **Ajustes** hay una guía para los dos sistemas. Instalada se abre a pantalla completa, con accesos directos (Partidos, Resultados, Clasificaciones, Jugadores) y funciona sin conexión con lo último que se consultó (`public/sw.js`).

## Datos de la federación

`npm run sync` descarga los datos y genera `data/fvf/season.json` (lo que lee la web) y `data/fvf/state.json` (estado y caché entre ejecuciones). Ambos se versionan en el repositorio.

### Qué se consulta

| Página pública NFG | Para qué |
| --- | --- |
| `NFG_LstPartidos_Exe` | Equipos del club en la temporada (código de club `1061`) |
| `NFG_LstPartidos` (horarios) | Partidos del club semana a semana: hora, campo, código de acta y marcador |
| `NFG_CmpJornada` + `_Exec` | Códigos de competición y grupo de cada equipo (solo la primera vez) |
| `NFG_VisCompeticiones_Grupo` | Calendario completo y resultados de cada equipo |
| `NFG_VisClasificacion` | Clasificación del grupo (con casa/fuera, goles y racha) |
| `NFG_CMP_Goleadores` | Goleadores del grupo (solo equipos con estadísticas individuales) |
| `NFG_CmpPartido` (actas) | Convocatorias, titulares, cambios, goles y tarjetas (solo esos equipos) |

Los marcadores se toman solo de las vistas donde la federación los publica en claro (horarios, ficha de equipo y clasificación). En las actas y en la vista por jornada la federación los ofusca y **no se intenta descifrarlos**.

Las jornadas completas de cada grupo (los partidos de todos los equipos, no solo del Retuerto) se leen de la misma consulta de horarios, filtrada por competición en semanas de 7 días (el máximo que admite). Se consultan solo las semanas con jornada, después de las actas, y una semana se da por cerrada tres días después de terminar.

### Uso prudente

La plataforma deja de responder (páginas vacías) si recibe muchas peticiones seguidas. El cliente (`lib/fvf/client.ts`):

- espera `requestDelayMs` (20 s por defecto) entre peticiones y hace como máximo `maxRequestsPerRun` (15) por ejecución, por debajo del límite observado;
- descarga una sola vez las semanas ya cerradas y las actas ya leídas;
- solo vuelve a pedir la ficha y la clasificación de un equipo si ha jugado desde la última vez (o cada 7 días);
- si detecta bloqueo, guarda lo obtenido y lo deja para la siguiente ejecución.

Entre semana una ejecución hace 3–5 peticiones; tras una jornada completa hacen falta varias ejecuciones seguidas de 15, por eso los fines de semana se ejecuta cada hora. La primera carga de la temporada (descubrir grupos y recorrer las semanas anteriores) se completa sola a lo largo de varias ejecuciones. En las pruebas, unas 15 peticiones en 2–3 minutos bastaron para provocar un bloqueo temporal, así que no conviene bajar la pausa. Antes de publicar conviene confirmar con la federación que este uso de sus datos públicos les parece bien.

### Configuración (`config/fvf.json`)

| Clave | Uso |
| --- | --- |
| `clubCode` | Código del club en la federación (`1061`) |
| `season` | Temporada: `fvfCode` es el código NFG (`22` = 2026‑2027); `start`/`end` delimitan las semanas a consultar |
| `playerStatsCategories` | Categorías con estadísticas individuales. Por defecto solo `senior` |
| `teams.<código>` | Ajustes por equipo: `name`, `slug`, `playerStats`, `hidden`, y `competitionCode`/`groupCode` si el grupo no se detecta solo |

Para cambiar de temporada, actualiza `season` (el estado se reinicia solo al cambiar `fvfCode`).

### Privacidad

Solo se guardan nombres de jugadores de los equipos con estadísticas individuales activadas, y únicamente los del Retuerto (de los rivales no se guarda ni se publica ningún dato personal, tampoco de la tabla de goleadores del grupo). La mayoría de la cantera son menores: activar sus estadísticas individuales (`playerStatsCategories` o `teams.<código>.playerStats`) es una decisión del club que requiere el consentimiento de las familias.

## Anuncios

Cada anuncio es un archivo `content/anuncios/<slug>.md` con cabecera:

```markdown
---
title: Inscripciones para la temporada 2027/28
date: 2027-05-01
category: Inscripciones
pinned: true          # fijado arriba…
expires: 2027-06-15   # …hasta esta fecha
teams: [alevin-2016-a]
draft: false
excerpt: Resumen opcional para la portada.
---

Texto en **Markdown**.
```

Se pueden crear y editar desde la web de GitHub (*Add file → Create new file*); al guardar, Vercel vuelve a publicar. `content/anuncios/_plantilla.md` sirve de modelo. El HTML incrustado y las imágenes en el Markdown se ignoran.

## Despliegue

1. Importa el repositorio en Vercel (preset Next.js, Node 22). Opcional: `NEXT_PUBLIC_SITE_URL` con el dominio final.
2. Las Actions de GitHub hacen el resto:
   - **Sincronizar datos de la federación** (`.github/workflows/sync-fvf.yml`): los fines de semana cada hora (6:15–21:15 UTC) y entre semana cada 3 horas. Funciona en los servidores de GitHub: no hace falta ningún ordenador encendido. Si hay cambios, hace commit de `data/fvf/` y Vercel vuelve a desplegar. Se puede lanzar a mano desde la pestaña *Actions*.

### Carga inicial acelerada

Al empezar la temporada (o con muchas actas atrasadas) hay cientos de páginas por leer. Si al terminar una ejecución queda trabajo pendiente (grupos sin descubrir, semanas sin recorrer, equipos por actualizar o actas sin leer) y esa ejecución ha avanzado, el workflow lanza otra enseguida en lugar de esperar al horario. Se para solo cuando no queda nada, cuando una ejecución no avanza (por ejemplo, porque la federación ha cortado) o tras 15 ejecuciones seguidas. Cada ejecución sigue respetando las 15 peticiones y los 20 s de pausa.

### Si la sincronización falla

- La web sigue mostrando los últimos datos buenos. Si llevan más de 36 horas sin actualizarse, muestra un aviso a los visitantes.
- Cada ejecución guarda en `data/fvf/state.json` (`health`) la última sincronización correcta, los fallos seguidos y el último error (`npm run sync -- --check` lo muestra).
- Si pasan más de 12 horas sin una sincronización correcta, la ejecución sale en rojo (GitHub envía un correo a quien configuró la tarea) y se abre una incidencia «La sincronización con la federación está fallando» con el error. Se cierra sola cuando vuelve a funcionar.
- Si el error dice que la federación ha cambiado el formato de su web, hay que adaptar `lib/fvf/parsers.ts`.
- GitHub desactiva las tareas programadas tras 60 días sin actividad; la sincronización hace commit en cada ejecución con cambios y, si no hay ninguno en 30 días, un commit vacío para mantenerse activa.
   - **CI**: lint, tipos, tests y build en cada pull request.

   El repositorio debe permitir que las Actions escriban (*Settings → Actions → General → Workflow permissions → Read and write*).

## Estructura

```
app/                 páginas (App Router)
components/          interfaz
content/anuncios/    anuncios en Markdown
config/fvf.json      configuración de la sincronización
data/fvf/            datos sincronizados (generado)
lib/fvf/             cliente, parsers y sincronización con la federación
lib/club.ts          proveedor de datos (federación → demo)
scripts/sync-fvf.ts  línea de comandos de la sincronización
tests/               tests con HTML real de la federación (tests/fixtures)
```

## Escudo y foto

Escudo en `public/escudo-retuerto.{svg,png,jpg}` y foto de cabecera en `public/hero-ibarreta.{webp,jpg}` (o rutas alternativas con `NEXT_PUBLIC_CLUB_CREST_PATH` y `NEXT_PUBLIC_CLUB_HERO_PATH`). `lib/branding.ts` reúne nombre, colores e iconos.
