# Gestión del club y portal de familias

Además de la web pública, el proyecto incluye:

- **`/gestion`**: panel interno del club, con un menú distinto para cada perfil.
- **`/mi-club`**: portal de las familias (citas con fisio, lotería, pagos, tienda, eventos, avisos).
- **`/acceso`**: entrada para los dos, con email y contraseña. La primera vez se pide un enlace por email («Es mi primera vez») que lleva a `/acceso/contrasena`; «He olvidado la contraseña» manda otro. «No estoy dado de alta» guarda una solicitud que la junta o secretaría resuelve en `/gestion/accesos` (crea la ficha y manda el enlace). Necesita `SUPABASE_SERVICE_ROLE_KEY`. Los enlaces vuelven a `/acceso/bienvenida` y se pueden abrir en otro dispositivo. Sin la contraseña actual solo se puede cambiar durante los 30 minutos siguientes a entrar con un enlace.

## Perfiles

Una persona puede tener **varios roles** (por ejemplo, entrenador y lotería).

| Rol | Qué gestiona |
| --- | --- |
| Administración | Todo, más usuarios, roles y ajustes. **No** ve datos de salud. |
| Presidencia / Junta | Cobros y cuentas (solo lectura). Añade, edita y borra apuntes de contabilidad, equipos, cuerpo técnico, jugadores, reservas de campo, familias, documentación, inscripciones, patrocinio, sorteos de lotería, anuncios, noticias de la web, eventos, voluntariado, productos de la tienda y espacios |
| Tesorería | Contabilidad, cobros y cuotas, domiciliaciones SEPA, lotería |
| Secretaría | Familias y tutores, jugadores, documentación, avisos, voluntariado |
| Coordinación deportiva | Equipos y cuerpo técnico, instalaciones, material, asistencia |
| Entrenador/a | Solo **sus** equipos: plantilla (con «apto/lesionado»), lesionados (fase, qué pueden hacer y vuelta), aviso de lesión a fisio, asistencia, avisos a su equipo |
| Fisioterapia | Jornada de hoy, agenda visual (con citas semanales en serie), horario, bloqueos, tipos de cita, fichas clínicas con lesiones por fases |
| Lotería | Sorteos, talonarios entregados, ventas |
| Tienda | Productos y pedidos de equipaciones |
| Eventos y campus | Eventos, inscripciones, voluntariado y turnos |
| Comunicación | Avisos (con fotos o cartel) |

Las familias no tienen rol: entran con el email de un **tutor** (dado de alta por secretaría en *Familias y socios*).

### Datos de salud (RGPD)

Lesiones, notas clínicas y el motivo de las citas son **solo de fisioterapia**: ni Administración ni Presidencia
los ven, y el registro de cambios no guarda su contenido, aunque sí quién abre cada ficha y cuándo.
El entrenador ve la fase (no entrena, entrena aparte, con el grupo con límites), la vuelta prevista y lo que fisio
escriba en «Para el entrenador». La familia lee lo que fisio escriba en «Para casa». Ni uno ni otra ven la lesión.

## Cómo está hecho

- **Base de datos**: schema propio `retuerto` en el Supabase compartido de LocalIA, aislado de otros proyectos
  (`supabase/migrations/20261226*`). Reversión completa en `supabase/rollback/`.
- **Permisos en Postgres**, no solo en la interfaz: la tabla `retuerto.recursos` dice qué roles leen y escriben
  cada tabla, y de ahí salen las políticas RLS. Las familias no leen tablas: usan las RPC `retuerto_portal_*`,
  que filtran siempre por su familia. `anon` no tiene acceso a nada.
- **Reglas que no dependen del navegador**: sin solapes en la agenda del fisio ni en las instalaciones (el campo
  se reserva entero o por mitades), stock de lotería y tienda, precios calculados en la base de datos.
- **Cobros**: todo lo que una familia debe es un *cargo* (cuota, lotería, tienda, evento, fisio). Al marcarlo
  pagado (Stripe o tesorería a mano) se crea solo el ingreso en contabilidad y se confirma lo pagado; si se
  deshace, el apunte desaparece.
- **Pagos online** con Stripe Checkout: el importe sale de la base de datos y el pago solo se confirma por el
  webhook (`/api/pagos/webhook`). Sin Stripe configurado, las familias ven las instrucciones para pagar en el club.
- **Escanear albarán** (Contabilidad › Movimientos): lee una foto o PDF en el propio dispositivo y rellena el gasto
  para revisarlo. Cómo funciona y cómo enseñarle formatos nuevos: `docs/ALBARANES.md`.
- **Preguntas del chat** (`/gestion/preguntas`, solo Administración): lo que el asistente de la web no ha entendido, sin datos de quién lo escribió. Necesita `SUPABASE_SERVICE_ROLE_KEY`; sin ella el chat funciona igual, pero no se apunta nada.
- **Registro de cambios** (`/gestion/auditoria`, solo Administración): contabilidad, cobros, lotería, familias, jugadores, usuarios, citas, equipos, eventos, anuncios, documentación, reservas y tienda quedan auditados (sin las notas de documentos y pedidos).

## Probar en local (sin Supabase)

```bash
npm run dev:local        # backend en memoria (PGlite) con datos ficticios
```

En `/acceso` aparece un selector de perfil (Administración, Tesorería, Fisioterapia, Entrenador, Familia…) para ver lo
que ve cada persona. Los datos se pierden al reiniciar. **Nunca** se activa en Vercel.

```bash
npm test                 # incluye tests/gestion-db.test.ts: permisos por rol, datos de salud, portal, cobros…
```

## Puesta en marcha en producción

1. **Migraciones** (en el Supabase compartido, con revisión previa): aplicar en orden
   `supabase/migrations/2026122*.sql`, después `supabase/seed/retuerto_tenant.sql` y
   `supabase/seed/retuerto_datos_iniciales.sql`. **No** aplicar `dev_local.sql` (datos ficticios).
   Después, revisar los *advisors* de seguridad de Supabase.
2. **Supabase Auth**:
   - *Confirm email* activado (viene así por defecto): la vinculación de cuentas confía en el email.
   - *URL Configuration → Redirect URLs*: añadir `https://<dominio>/auth/confirmar` y `https://<dominio>/acceso/bienvenida`.
   - Opcional: personalizar en castellano los emails *Confirm signup*, *Magic link* y *Reset password*.
   - *SMTP propio*: sin él, el correo de serie de Supabase solo llega a miembros de la organización y con un cupo mínimo.
3. **Primer administrador**: insertar su ficha a mano una vez (luego se gestionan desde *Usuarios y roles*):
   ```sql
   insert into retuerto.staff (email, nombre, roles) values ('persona@club.es', 'Nombre', '{admin}');
   ```
   Al entrar en `/acceso` con ese email, la cuenta se vincula sola.
4. **Variables en Vercel**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`
   y, para pagos online, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` y `SUPABASE_SERVICE_ROLE_KEY`
   (ver `.env.example`).
5. **Stripe**: webhook a `https://<dominio>/api/pagos/webhook` con `checkout.session.completed` y
   `checkout.session.async_payment_succeeded`.
6. Desde el panel: dar de alta al staff con sus roles, cargar familias y tutores, revisar cuentas, categorías y
   presupuesto, poner el horario de fisio y crear las cuotas de la temporada.

## Pendiente o a decidir con el club

- **Lotería online**: comprobar con la administración de lotería y la normativa aplicable la venta de
  participaciones por internet antes de activar «Venta en Mi club».
- **Remesas SEPA**: los mandatos se guardan (solo tesorería ve el IBAN); falta generar el fichero XML de la remesa.
- **Fotos de los anuncios**: quien puede escribir en el tablón sube hasta 6 por anuncio. El navegador las reduce a 1600 px y quita los datos de la cámara. Se guardan en `retuerto.aviso_imagenes` y se sirven por `/api/anuncios/imagen/<id>`, solo a quien puede ver el anuncio. Al quitarlas o borrar el anuncio se borran.
- **Noticias de la web**: se escriben en `/gestion/noticias` (de momento, Presidencia) y salen en la portada y en `/anuncios` al guardar, sin desplegar. La web las lee con `retuerto_servicio_noticias` (necesita `SUPABASE_SERVICE_ROLE_KEY`). Para dárselo a Comunicación, ver la cabecera de la migración `20270102180000_retuerto_noticias.sql`.
- **Emails**: el envío por email está por hacer. Los avisos al móvil están en [AVISOS.md](AVISOS.md).
- **Subida de documentos** (DNI, reconocimientos): hoy se registra el estado; adjuntar ficheros necesitaría Supabase Storage.
- **Facturas/recibos** en PDF y **TicketBAI** para ventas de la tienda, si el club lo necesita.
