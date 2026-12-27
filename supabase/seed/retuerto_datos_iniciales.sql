-- =============================================================================
-- SD Retuerto Sport — datos iniciales de configuración
-- -----------------------------------------------------------------------------
-- Estructura de partida que el club puede cambiar desde /gestion: cuentas,
-- plan de categorías contables, tipos de cita de fisio, espacios, ajustes y los
-- equipos de la temporada (los mismos slugs que la web pública).
-- Sin personas, importes ni datos inventados. Idempotente.
-- =============================================================================

insert into retuerto.ajustes (clave, valor, descripcion) values
  ('temporada', '"2026-2027"', 'Temporada en curso'),
  ('fisio.antelacion_horas', '2', 'Horas mínimas de antelación para pedir cita desde el portal'),
  ('fisio.dias_max', '30', 'Días hacia delante que se pueden reservar'),
  ('fisio.horas_cancelacion', '24', 'Horas mínimas para que una familia cancele su cita'),
  ('fisio.confirmacion_automatica', 'true', 'true = las citas del portal quedan confirmadas; false = la fisio las confirma'),
  ('pagos.instrucciones', '"Si prefieres no pagar online, pregunta en el club cómo hacerlo e indica el concepto y el nombre del jugador."', 'Texto para las familias en Pagos')
on conflict (clave) do nothing;

insert into retuerto.cuentas (nombre, tipo, orden) values
  ('Caja', 'caja', 1),
  ('Banco', 'banco', 2),
  ('Pagos online (Stripe)', 'pasarela', 3)
on conflict (nombre) do nothing;

insert into retuerto.categorias_contables (nombre, tipo, clave, orden) values
  ('Cuotas', 'ingreso', 'cuotas', 1),
  ('Lotería', 'ingreso', 'loteria', 2),
  ('Tienda y equipaciones', 'ingreso', 'tienda', 3),
  ('Eventos y campus', 'ingreso', 'eventos', 4),
  ('Fisioterapia', 'ingreso', 'fisio', 5),
  ('Patrocinio', 'ingreso', 'patrocinio', 6),
  ('Subvenciones', 'ingreso', 'subvenciones', 7),
  ('Cantina', 'ingreso', 'cantina', 8),
  ('Otros ingresos', 'ingreso', 'otros', 9),
  ('Federación y licencias', 'gasto', 'federacion', 1),
  ('Arbitrajes', 'gasto', 'arbitrajes', 2),
  ('Material deportivo', 'gasto', 'material', 3),
  ('Equipaciones', 'gasto', 'equipaciones', 4),
  ('Desplazamientos', 'gasto', 'desplazamientos', 5),
  ('Instalaciones', 'gasto', 'instalaciones', 6),
  ('Fisioterapia y botiquín', 'gasto', 'fisio_gasto', 7),
  ('Seguros', 'gasto', 'seguros', 8),
  ('Compra de lotería', 'gasto', 'loteria_compra', 9),
  ('Eventos y campus', 'gasto', 'eventos_gasto', 10),
  ('Gestoría y bancos', 'gasto', 'gestoria', 11),
  ('Otros gastos', 'gasto', 'otros_gastos', 12)
on conflict (clave) do nothing;

insert into retuerto.fisio_tipos (nombre, minutos, color, orden)
select v.* from (values
  ('Valoración', 45, '#7a1f3d', 1),
  ('Tratamiento', 30, '#1f5f7a', 2),
  ('Seguimiento', 20, '#2f7a1f', 3),
  ('Readaptación', 45, '#8a5a00', 4)) as v(nombre, minutos, color, orden)
where not exists (select 1 from retuerto.fisio_tipos t where t.nombre = v.nombre);

insert into retuerto.espacios (nombre, tipo, divisible, orden) values
  ('Campo de Ibarreta', 'campo', true, 1),
  ('Vestuarios', 'vestuario', false, 2),
  ('Sala de fisioterapia', 'sala', false, 3)
on conflict (nombre) do nothing;

insert into retuerto.equipos (slug, nombre, categoria, temporada, orden) values
  ('primer-equipo', 'Primer equipo', 'senior', '2026-2027', 1),
  ('aficionado-b', 'Aficionado B', 'senior', '2026-2027', 2),
  ('juvenil-a', 'Juvenil A', 'juvenil', '2026-2027', 3),
  ('juvenil-b', 'Juvenil B', 'juvenil', '2026-2027', 4),
  ('cadete-a', 'Cadete A', 'cadete', '2026-2027', 5),
  ('cadete-b', 'Cadete B', 'cadete', '2026-2027', 6),
  ('cadete-c', 'Cadete C', 'cadete', '2026-2027', 7),
  ('infantil-honor', 'Infantil Honor', 'infantil', '2026-2027', 8),
  ('infantil-2013-b', 'Infantil 2013 B', 'infantil', '2026-2027', 9),
  ('infantil-2014-b', 'Infantil 2014 B', 'infantil', '2026-2027', 10),
  ('infantil-txiki', 'Infantil Txiki', 'infantil', '2026-2027', 11),
  ('alevin-2015-a', 'Alevín 2015 A', 'alevin', '2026-2027', 12),
  ('alevin-2015-b', 'Alevín 2015 B', 'alevin', '2026-2027', 13),
  ('alevin-2016-a', 'Alevín 2016 A', 'alevin', '2026-2027', 14),
  ('alevin-2016-b', 'Alevín 2016 B', 'alevin', '2026-2027', 15),
  ('benjamin-2017-a', 'Benjamín 2017 A', 'benjamin', '2026-2027', 16),
  ('benjamin-2017-b', 'Benjamín 2017 B', 'benjamin', '2026-2027', 17),
  ('benjamin-2018', 'Benjamín 2018', 'benjamin', '2026-2027', 18)
on conflict (slug) do nothing;
