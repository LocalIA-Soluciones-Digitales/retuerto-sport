-- =============================================================================
-- SD Retuerto Sport — Presidencia / Junta añade y edita sorteos, anuncios, eventos,
--   turnos, voluntarios, productos de la tienda y espacios. Hasta ahora solo los veía.
--   Las políticas leen retuerto.recursos: no hay que regenerarlas.
-- =============================================================================

update retuerto.recursos set escribir = array_append(escribir, 'presidencia')
 where tabla in ('loteria_sorteos', 'avisos', 'eventos', 'turnos', 'voluntarios', 'tienda_productos', 'espacios')
   and not ('presidencia' = any (escribir));
