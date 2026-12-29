# Notificaciones Web Push — laboratorio

Esta primera fase permite comprobar una entrega real de Web Push en el dispositivo propio. Solo aparece en `/mi-club-demo/notificaciones`. No lee datos privados, no almacena suscripciones en Supabase ni envía noticias a grupos.

- Servidor HTTPS, manifest PWA existente y service worker `public/sw.js`.
- En iOS/iPadOS 16.4 o posterior: añadir la app a la pantalla de inicio y abrirla desde el icono antes de pedir autorización.
- Variables exclusivas de la instalación de laboratorio: `RETUERTO_PORTAL_DEMO=1`, `RETUERTO_PUSH_PUBLIC_KEY`, `RETUERTO_PUSH_PRIVATE_KEY`, `RETUERTO_PUSH_DEMO_CODE`. Generar las llaves con `npx web-push generate-vapid-keys`. Guardar la clave privada y un código aleatorio largo como secretos del proyecto, nunca en Git. En otro dominio/proyecto la ruta de demo debe adaptarse o quedar desactivada.
- La ruta de envío comprueba el origen y el código, restringe los servidores push, valida las claves de la suscripción y utiliza un mensaje fijo. No funciona como un envío general.
- Activar permisos, enviar prueba, comprobar el aviso del sistema y su destino al tocarlo. Desactivar suscripción desde la misma pantalla.

## Siguiente fase (no implementada)
Guardar un identificador de instalación/suscripción con consentimiento y preferencias, permitir bajas, revocar cuando corresponda, vincular cuentas y equipos con autorización, enviar únicamente desde roles autorizados con registro de auditoría e idempotencia, limitar frecuencia y eliminar suscripciones caducadas. Enviar primero avisos públicos; para novedades privadas usar textos genéricos sin importes, salud ni nombres de menores y exigir autenticación al abrir el mensaje. Integrar la publicación de noticias y avisos en el flujo de envío, con cola persistente y pruebas contra una base aislada. La recepción final depende del dispositivo y del servicio push.

## Segunda fase: avisos públicos sin cuenta

En portada y Ajustes está disponible la prueba privada de noticia, resultado y horario, con el favorito existente. El botón de activación permanente aparece únicamente si se configura una base de datos dedicada al laboratorio. La preferencia sigue siendo de un único equipo, como en la aplicación original. No se piden permisos automáticamente.

Preparación para integración: revisar y ejecutar `docs/push-storage.sql` únicamente en una base de pruebas autorizada; comprobar RLS y grants. Variables de servidor exclusivas: `RETUERTO_PUSH_ENABLED=1`, `RETUERTO_PUSH_DB_URL`, `RETUERTO_PUSH_DB_PUBLISHABLE_KEY`, `RETUERTO_PUSH_STORE_SECRET`, `RETUERTO_PUSH_DISPATCH_SECRET` (además de VAPID). Mantener desactivado hasta verificar la base, consentimiento, privacidad, rate limiting del endpoint y pruebas de capacidad. No usar la base de otro producto ni introducir claves en Git.

Ejecutar POST autenticado a `/api/push/dispatch` con `Authorization: Bearer <secreto>` al terminar el despliegue/sincronización, y periódicamente para vaciar la cola (límite 20 por invocación). No scrapea la federación; lee los datos que la aplicación ya tiene publicados. La primera llamada crea línea base sin enviar históricos. Las siguientes registran nuevas noticias, resultados confirmados recientes y horarios confirmados o aplazamientos; la firma de evento evita repetición por cada consulta. Las bajas eliminan la suscripción y su cola. Los fallos temporales tienen reintentos y los 404/410 eliminan endpoints caducados. El envío es al menos una vez, con tag estable para reducir duplicados tras un fallo de confirmación. Revisar volumen/límites antes de producción. No se ha configurado ningún disparador remoto ni habilitado la base todavía.

Las citas privadas quedan separadas: integrar con el flujo de reserva, modificación y cancelación que ya verifica permisos, vincular dispositivo a sesión/familia en el servidor y revocar en logout o cambio de cuenta. Programar recordatorios con cancelación en cola y avisos genéricos, sin nombres ni datos médicos. No activar ese flujo hasta contar con la base y pruebas de autorización reales.

La función privada por credencial de servidor `supabase/functions/push-store` accede a las tablas con la clave de servicio interna de Supabase. Configurar el hash SHA-256 de un secreto aleatorio de 32 bytes en `retuerto_push_config` y la credencial original únicamente en Vercel como variable sensible. No exportar la clave service_role. El endpoint de registro limita solicitudes por minuto.

## Tercera fase: aviso tras publicación
El workflow `.github/workflows/push-after-deploy.yml` debe existir en la rama predeterminada de este repositorio independiente, porque Vercel emite `repository_dispatch` después de que un despliegue se complete. Filtra por proyecto, rama de laboratorio y entorno producción. La ruta de envío verifica una identidad efímera OIDC de GitHub, incluyendo repositorio, workflow, rama, emisor, audiencia y firma, y exige que el SHA publicado coincida con el despliegue. Nunca acepta marcadores o noticias del webhook: lee los datos que la aplicación ya tiene publicados. Se mantiene la revisión de 15 minutos como respaldo, con deduplicación y cola persistente. No modifica la frecuencia de sincronización FVF.
