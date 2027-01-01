-- =============================================================================
-- SD Retuerto Sport — Presidencia / Junta añade, edita y borra también lo deportivo y lo del club:
--   equipos, cuerpo técnico, jugadores, reservas de campo, familias, tutores, solicitudes de socio,
--   documentación e inscripciones. Contabilidad, cobros, lotería y pedidos siguen igual.
--   Las políticas leen retuerto.recursos: no hay que regenerarlas.
-- =============================================================================

update retuerto.recursos set escribir = array_append(escribir, 'presidencia')
 where tabla in ('equipos', 'equipo_staff', 'jugadores', 'espacio_reservas', 'familias', 'familia_tutores', 'socio_solicitudes', 'documentos', 'inscripciones')
   and not ('presidencia' = any (escribir));
