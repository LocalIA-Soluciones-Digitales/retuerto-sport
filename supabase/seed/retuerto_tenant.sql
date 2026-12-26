-- =============================================================================
-- Alta del tenant SD Retuerto Sport en la plataforma LocalIA
-- -----------------------------------------------------------------------------
-- Solo inserta UNA fila en public.clientes, como el resto de proyectos.
-- Idempotente. NO EJECUTAR EN PRODUCCIÓN sin revisión.
-- =============================================================================

insert into public.clientes (nombre_negocio, slug, tipo_proyecto, estado, notas)
values ('SD Retuerto Sport', 'sd-retuerto-sport', 'saas', 'activo',
        'Barakaldo (Bizkaia). Club de fútbol: web pública + panel de gestión (/gestion) y portal de familias (/mi-club).')
on conflict (slug) do nothing;

select id as cliente_id from public.clientes where slug = 'sd-retuerto-sport';
