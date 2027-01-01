# Avisos al móvil

Notificaciones web estándar (Web Push), sin servicios de pago. Cada dispositivo elige lo suyo en
`/ajustes#avisos`, `/mi-club/notificaciones` o, el personal, en `/gestion/cuenta#avisos`.

| Quién | Avisos |
|---|---|
| Cualquiera | Horario confirmado, cambiado o aplazado · recordatorio la tarde anterior · resultado |
| Familias | Citas del fisio · recordatorio de cita · pagos registrados · anuncios |
| Fisio | Citas nuevas, cambiadas y canceladas · lesión avisada por un entrenador · resumen de mañana · anuncios |

Equipos: «Mi equipo» (el favorito, más los de los hijos o los que entrena), «Elegir equipos» o «Todos».
Con tres o más avisos de partidos del mismo tipo a la vez, llega uno solo.

## Cómo funciona

1. Los triggers de `20261231100000_retuerto_push.sql` encolan avisos (`push_cola`) si alguien los va a recibir.
2. `lib/avisos/enviar.ts` los envía al terminar la acción que los ha creado.
3. Tras cada sincronización, `npm run avisos` manda los partidos a `POST /api/avisos`, que los compara con
   `push_partidos`. La primera carga no avisa de nada.
4. Los recordatorios salen de 17:00 a 22:30, con la sincronización o con la tarea diaria de Vercel (`vercel.json`).

De 22:30 a 8:30, los cambios de partidos esperan a la siguiente sincronización de la mañana.
Ningún aviso lleva el nombre del jugador, el motivo de la cita ni datos de salud.

## Puesta en marcha

1. Aplicar la migración `20261231100000_retuerto_push.sql`.
2. Generar las claves: `npx web-push generate-vapid-keys`.
3. En Vercel (Production): `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET` (texto largo al azar) y
   `SUPABASE_SERVICE_ROLE_KEY` si no estaba.
4. En GitHub → Settings → Secrets and variables → Actions: `CRON_SECRET`, con el mismo valor.
5. Volver a desplegar.

Sin las claves, la web funciona igual y el panel dice que los avisos aún no están disponibles.
Si se cambian las claves VAPID, cada dispositivo tiene que volver a activar los avisos.

## Límites

- iPhone y iPad: solo con la web añadida a la pantalla de inicio (iOS 16.4 o posterior).
- Los resultados no son en directo: dependen de la federación y de la sincronización.

## Quitar los avisos

`drop trigger` de `fisio_citas_push`, `notificaciones_push` y `avisos_push` deja de generar avisos sin tocar nada más.

## Sincronización a su hora

GitHub se salta la mayoría de las ejecuciones programadas (unas 2 al día). Por eso la lanza una tarea de Supabase
(`20261231110000_retuerto_sincronizacion.sql`): cada hora el fin de semana y cada 3 entre semana, de 6:05 a 21:05 UTC.
Necesita en Supabase → Vault un secreto `retuerto_github_token`: un token *fine-grained* de GitHub, solo para este
repositorio, con **Actions: Read and write**. Cuando caduque, se actualiza ahí; mientras, queda el horario de GitHub.
