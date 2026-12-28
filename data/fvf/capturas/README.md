# Capturas manuales (copia de seguridad)

Datos **públicos** de la Federación Vizcaína de Fútbol capturados a mano cuando el
raspador no los alcanza (límite de peticiones) o la federación los ofusca. Se guardan
aquí para poder **reponerlos con un comando** si alguna vez se pierden (por ejemplo tras
un reinicio del estado) sin depender de la carpeta temporal.

- **`parsed-jornadas.json`** — resultados completos de los 18 grupos, jornada a jornada
  (todos los equipos, no solo el Retuerto). Sacado de los PDF del calendario con
  `parse2.mjs`. Lo consume `scripts/import-jornadas.ts`.
- **`actas/*.txt`** — actas de partido en texto (`pdftotext -raw -enc UTF-8`), para las
  estadísticas de jugador de cantera/benjamín. Las consume `scripts/import-actas.ts`.

## Cómo restaurar

Si el estado (`data/fvf/state.json`) perdiera las jornadas o las actas, desde la raíz
del repositorio:

```bash
npx tsx scripts/import-actas.ts    data/fvf/capturas/actas               --write
npx tsx scripts/import-jornadas.ts data/fvf/capturas/parsed-jornadas.json --write
npm run sync -- --rebuild
git add data/fvf && git commit -m "Restaurar jornadas y actas capturadas" && git push
```

Es **idempotente**: si los datos ya están, no los duplica. Los partidos del propio
Retuerto se completan con el marcador real (en claro) de su acta. Cuando el raspador
alcanza un partido ya cargado a mano, `buildSportsData` se queda con el del raspador
(deduplica por grupo·jornada·local·visitante), así que no hay filas repetidas.

> Nota: no hace falta tocar esto en el día a día. El raspador rellena solo las tablas de
> grupo cada finde (`syncLeagues`, con cupo reservado) y las actas conforme la federación
> las publica. Esto es solo el respaldo «por si acaso».
