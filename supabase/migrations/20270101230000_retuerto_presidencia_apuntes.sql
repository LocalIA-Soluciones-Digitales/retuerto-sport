-- =============================================================================
-- SD Retuerto Sport — Presidencia / Junta también apunta ingresos y gastos (a mano o
--   escaneando un albarán). Cuentas, categorías, cobros y cuotas siguen siendo de tesorería.
--   Las políticas leen retuerto.recursos: no hay que regenerarlas.
-- =============================================================================

update retuerto.recursos set escribir = array_append(escribir, 'presidencia')
 where tabla = 'movimientos'
   and not ('presidencia' = any (escribir));
