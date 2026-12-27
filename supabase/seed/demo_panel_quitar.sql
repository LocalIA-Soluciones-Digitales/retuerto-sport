-- =============================================================================
-- QUITA LOS DATOS DE DEMOSTRACIÓN cargados con demo_panel.sql
-- -----------------------------------------------------------------------------
-- Borra solo las filas con created_at = ajustes 'demo.datos' (el instante de la
-- carga), sus filas hijas y su rastro en auditoría. Lo que el club haya creado
-- después no se toca.
--   supabase db query --linked -f supabase/seed/demo_panel_quitar.sql
-- =============================================================================
begin;

do $$
declare
  t timestamptz := (select (valor #>> '{}')::timestamptz from retuerto.ajustes where clave = 'demo.datos');
  tabla text;
begin
  if t is null then
    raise exception 'No hay datos de demostración cargados (falta ajustes demo.datos)';
  end if;
  -- Hijas antes que madres. asistencia, tienda_lineas y los apuntes automáticos
  -- de los cobros caen en cascada.
  foreach tabla in array array[
    'fisio_notas', 'lesiones', 'fisio_citas', 'fisio_bloqueos', 'fisio_horario',
    'entrenamientos', 'espacio_reservas', 'inscripciones', 'eventos',
    'tienda_pedidos', 'tienda_productos', 'loteria_pedidos', 'loteria_asignaciones', 'loteria_sorteos',
    'cargos', 'movimientos', 'cuotas_conceptos', 'presupuestos',
    'notificaciones', 'socio_solicitudes', 'mandatos_sepa', 'documentos', 'avisos',
    'material_prestamos', 'material', 'turnos', 'voluntarios', 'patrocinadores',
    'jugadores', 'familia_tutores', 'familias', 'equipo_staff', 'staff']
  loop
    execute format('delete from retuerto.%I where created_at = $1', tabla) using t;
  end loop;

  update retuerto.cuentas set saldo_inicial_centimos = 0
   where (nombre = 'Banco' and saldo_inicial_centimos = 2400000) or (nombre = 'Caja' and saldo_inicial_centimos = 85000);

  delete from retuerto.ajustes where clave = 'demo.datos';
  -- Rastro de la carga y de este borrado (solo contienen datos ficticios).
  delete from retuerto.auditoria where at in (t, now());
end $$;

commit;
