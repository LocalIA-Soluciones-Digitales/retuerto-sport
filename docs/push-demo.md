# Notificaciones Web Push — laboratorio

Esta primera fase permite comprobar una entrega real de Web Push en el dispositivo propio. Solo aparece en `/mi-club-demo/notificaciones`. No lee datos privados, no almacena suscripciones en Supabase ni envía noticias a grupos.

- Servidor HTTPS, manifest PWA existente y service worker `public/sw.js`.
- En iOS/iPadOS 16.4 o posterior: añadir la app a la pantalla de inicio y abrirla desde el icono antes de pedir autorización.
- Variables exclusivas de la instalación de laboratorio: `RETUERTO_PORTAL_DEMO=1`, `RETUERTO_PUSH_PUBLIC_KEY`, `RETUERTO_PUSH_PRIVATE_KEY`, `RETUERTO_PUSH_DEMO_CODE`. Generar las llaves con `npx web-push generate-vapid-keys`. Guardar la clave privada y un código aleatorio largo como secretos del proyecto, nunca en Git. En otro dominio/proyecto la ruta de demo debe adaptarse o quedar desactivada.
- La ruta de envío comprueba el origen y el código, restringe los servidores push, valida las claves de la suscripción y utiliza un mensaje fijo. No funciona como un envío general.
- Activar permisos, enviar prueba, comprobar el aviso del sistema y su destino al tocarlo. Desactivar suscripción desde la misma pantalla.

## Siguiente fase (no implementada)
Guardar un identificador de instalación/suscripción con consentimiento y preferencias, permitir bajas, revocar cuando corresponda, vincular cuentas y equipos con autorización, enviar únicamente desde roles autorizados con registro de auditoría e idempotencia, limitar frecuencia y eliminar suscripciones caducadas. Enviar primero avisos públicos; para novedades privadas usar textos genéricos sin importes, salud ni nombres de menores y exigir autenticación al abrir el mensaje. Integrar la publicación de noticias y avisos en el flujo de envío, con cola persistente y pruebas contra una base aislada. La recepción final depende del dispositivo y del servicio push.
