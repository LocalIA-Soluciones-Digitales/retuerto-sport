# Auditoría de datos · SD Retuerto Sport

Fecha: 26/12/2026 · Datos analizados: `data/fvf/season.json` y `data/fvf/state.json` en `e123b5b` (última sincronización correcta: 26/12/2026 16:06 UTC). No se ha modificado ningún dato real ni se ha hecho ninguna petición a la federación.

## 1. Modelo de datos

No hay base de datos en `HEAD`: los datos deportivos son un JSON generado y versionado. El modelo está en `lib/models.ts`.

| Entidad | Origen | Clave | Relación |
| --- | --- | --- | --- |
| Temporada | `config/fvf.json` | `id` (`2026-27`), `fvfCode` (`22`) | Una sola por despliegue |
| Categoría | Fija en `lib/fvf/teams.ts` | `CategoryId` | 7 valores |
| Competición | Federación (grupo) | `groupCode` o `sin-grupo-<equipo>` | 1 por equipo y grupo |
| Equipo | Federación (club `1061`) | `slug` estable | → competición, → categoría |
| Partido | Federación (horarios + ficha) | código de acta o `<equipo>-j<jornada>` | → equipo, → competición |
| Clasificación, goleadores | Federación | `competitionId` | → competición |
| Jugador (estadística) | Actas de la federación | `teamId` + `playerId` | → equipo |
| Anuncio | `content/anuncios/*.md` | nombre de archivo | `teams` opcional |
| Usuarios, roles | **No existen en `HEAD`** | — | Otra sesión los está creando con Supabase (sin confirmar en git). Fuera de este análisis |

## 2. Comprobaciones (134 partidos, 18 equipos, 18 competiciones)

| # | Comprobación | Resultado |
| --- | --- | --- |
| 1 | Integridad referencial partido → equipo / competición | ✅ 0 huérfanos; 0 partidos con competición distinta a la de su equipo |
| 2 | Duplicados | ✅ 0 ids de partido repetidos; 0 actas repetidas en `state.weekMatches`; 51 competiciones únicas |
| 3 | Fechas inconsistentes | ✅ Todas dentro de la temporada (19/09/2026 – 23/05/2027). ⚠️ 1 partido sin fecha por error de lectura (D-01) |
| 4 | Equipos sin temporada | ✅ Todos en `2026-27` |
| 5 | Partidos en temporada incorrecta | ✅ 0 |
| 6 | Resultados incompletos | ✅ 0 marcadores parciales |
| 7 | Finalizados sin marcador | ✅ 0 (el estado `finished` solo se asigna si hay marcador) |
| 8 | Futuros con estado incorrecto | ✅ 0 hoy. ❌ **Pero el estado se congela al sincronizar** (D-02) |
| 9 | Clasificaciones inconsistentes | ⚠️ 0 clasificaciones, 0 goleadores, 0 actas cargadas (D-03) |
| 10 | Consultas costosas | ⚠️ Varias páginas hacen `teams.find` dentro de bucles de partidos (O(n·m)); con 18 equipos y 134 partidos es despreciable. No requiere cambios hoy |
| 11 | Relaciones mal definidas | ⚠️ 14 de 18 equipos con competición provisional `sin-grupo-*` (D-03) |
| 12 | Índices | No aplica (JSON en memoria) |
| 13 | Validaciones | ⚠️ Los parsers aceptaban una fecha como nombre de rival (D-01). Corregido |
| 14 | Concurrencia | ✅ La sincronización corre en un único workflow de GitHub (`concurrency` en el workflow) y escribe un solo fichero por ejecución. Sin riesgo observado |
| 15 | Zona horaria | ✅ Fechas guardadas en ISO con desfase de Europe/Madrid (`madridIso`, incluido el cambio de hora; 94 con +01:00, 39 con +02:00) y mostradas con `timeZone: 'Europe/Madrid'`. ⚠️ Se ordenaban como texto (D-04). ⚠️ «Hoy» de los anuncios se calcula en UTC (D-05) |

## 3. Problemas

### D-01 · P2 · Error de origen + error de lectura · ✅ corregido en el parser
- **Evidencia:** partido `infantil-honor-j4`: `away: "14-11-2026"`, `date: null`. En `state.teamPages['13689']` la fila de la jornada 4 tiene solo dos líneas: el Retuerto y la fecha. La federación no publica el rival (sin asignar o retirado) y el parser tomaba la línea por posición.
- **Solución:** `parseTeamPage` reconoce la fecha por su formato; si falta el rival, la web muestra «Rival por confirmar» y conserva la fecha. Test con la estructura real.
- **Nota:** `season.json` no se ha tocado a mano. El dato se corregirá solo cuando la sincronización vuelva a leer la ficha de ese equipo (como mucho en 7 días o tras su próximo partido). Hasta entonces el partido aparece en «Próximos → Fecha por confirmar» con el texto erróneo.

### D-02 · P1 · Error de consulta · ✅ corregido
- `lib/fvf/sync.ts → statusFor()` fija `scheduled`/`pending` con la hora de la sincronización. Si la sincronización se para, los partidos pasados siguen siendo `scheduled`. La web consumía ese estado tal cual en `/partidos` y en la ficha de equipo.
- **Solución:** el estado se recalcula al mostrar (`lib/schedule.ts → withLiveStatus`), aplicado en `getClubData`. No se altera el JSON ni se inventan resultados: sin marcador, un partido pasado queda «Sin resultado».

### D-03 · P1 · Error de sincronización (en curso, no de código)
- Carga inicial incompleta: 4 de 18 equipos con grupo detectado y ficha descargada; 0 clasificaciones, 0 goleadores, 0 actas. Avisos de la última ejecución: «No se pudo leer la lista de equipos del club» y «La federación ha dejado de responder (posible límite de peticiones)». `health.failures = 2`.
- El diseño es correcto (15 peticiones por ejecución, 20 s de pausa, relanzado automático). Es una limitación del origen; la otra sesión «sync-fvf.yml» trabaja en el workflow. **Acción:** vigilar que `pendingWork` llegue a 0; si no avanza en 48 h, revisar el bloqueo.
- Mientras tanto, la web lo explica en `/clasificaciones` (UX-05).

### D-04 · P3 · Error de presentación · ✅ corregido
- Los partidos se ordenaban comparando las cadenas ISO. Con desfases distintos (+02:00 / +01:00) el orden de texto no es el temporal en la noche del cambio de hora. `byDate` compara instantes. Test incluido.

### D-05 · P3 · Error de presentación · ⏸ (fichero asignado a la otra sesión)
- `lib/announcements.ts` usa `new Date().toISOString().slice(0, 10)` como «hoy»: entre las 00:00 y la 01:00/02:00 de Madrid, un anuncio con la fecha del día aún no se publica y la caducidad se evalúa un día tarde. Arreglo: `dayKey()` de `lib/calendar-dates.ts`.

### D-06 · P0 · Privacidad de menores · ✅ corregido con autorización
- `config/fvf.json → playerStatsCategories` incluye `juvenil, cadete, infantil, alevin, benjamin` desde el commit `9c5a522` (26/12/2026). El README dice que por defecto solo debe ser `senior` y que activarlo para la cantera «es una decisión del club que requiere el consentimiento de las familias».
- Hoy no hay jugadores publicados (0 actas leídas), pero **en cuanto la sincronización lea actas se publicarán nombres, dorsales, minutos, goles y tarjetas de niños de 8 a 17 años** en `/jugadores`, `/estadisticas` y `/comparar`, indexables por buscadores.
- Con autorización del responsable, `playerStatsCategories` vuelve a `["senior"]`. Para reactivarlo en la cantera hace falta el consentimiento documentado (PENDIENTES P-01).

### D-07 · P2 · Error de origen · Web pública actual
- Strapi: `horarios` (11/11/2025), `resultados` (10/11/2025), `clasificacion` (11/11/2024) sin actualizar; noticias con caracteres U+FFFD (codificación dañada al importar). No hay código de esa web en este equipo.

## 4. Tipos de error (resumen)

| Tipo | Casos |
| --- | --- |
| Presentación | D-04, D-05, etiqueta «Pendiente» ambigua |
| Consulta | D-02 |
| Modelo | Ninguno grave; `MatchStatus` mezcla «sin fecha» y «sin resultado» en `pending` (mitigado en la presentación) |
| Origen | D-01 (fila sin rival), D-07 |
| Sincronización | D-03 |

## 5. Analítica

**No existe**: ni GA4, ni Matomo, ni Search Console verificable desde el código, ni eventos propios (la web pública actual tampoco carga etiquetas de analítica en su HTML). No hay métricas que analizar y no se inventan.

### Propuesta (no implementada: requiere decisión sobre consentimiento)

1. **Herramienta:** analítica sin cookies y sin datos personales (Vercel Web Analytics, Plausible o Matomo en modo sin cookies). Evita el banner de consentimiento de la LSSI (art. 22.2) para la medición básica. GA4 obligaría a banner y consentimiento previo.
2. **Eventos** (solo con identificadores de equipo/categoría, nunca nombres de jugadores, teléfonos ni correos):

| Evento | Propiedades | Dónde |
| --- | --- | --- |
| `view_team` | `team`, `category` | ficha de equipo |
| `view_match` | `team`, `status` | — (no hay ficha de partido hoy) |
| `view_standings` | `team` | `/clasificaciones` |
| `filter_results` | `filter` (`category`/`team`/`where`/`date`), `value` (slug) | `Fixtures` |
| `select_season` | — | solo si se añade más de una temporada |
| `team_jump` | `team`, `origin` (`home`/`familias`) | selector nuevo |
| `calendar_download` | `team` | botón .ics |
| `contact_click` | `channel` (`federado`/`escolar`/`email`/`form`) | `/club`, `/familias` |
| `registration_interest` | — | enlaces de inscripción en `/familias` |
| `form_submit_success` / `form_submit_error` | `form` | no hay formularios hoy |

3. **Preguntas a responder:** ¿qué equipos se consultan más?, ¿llegan las familias al .ics?, ¿se usa más móvil o escritorio?, ¿cuánta gente acaba en `/clasificaciones` vacía?
4. Medir Core Web Vitals reales con la misma herramienta (o el informe de Vercel).
