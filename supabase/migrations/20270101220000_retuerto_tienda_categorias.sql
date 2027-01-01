-- =============================================================================
-- SD Retuerto Sport — Categorías de los productos de la tienda.
-- Se elige al dar de alta el producto y sirve para filtrar en el panel y en «Mi club».
-- Las mismas claves están en lib/gestion/tienda.ts.
-- =============================================================================
alter table retuerto.tienda_productos add column categoria text not null default 'otros'
  check (categoria in ('equipacion', 'entrenamiento', 'paseo', 'bolsas', 'accesorios', 'otros'));

-- Los productos que ya había se clasifican por su nombre.
update retuerto.tienda_productos set categoria = case
  when nombre ~* 'mochila|bolsa|macuto|zapatiller' then 'bolsas'
  when nombre ~* 'entren' then 'entrenamiento'
  when nombre ~* 'equipaci' then 'equipacion'
  when nombre ~* 'ch[aá]ndal|sudadera|anorak|chaqueta|polo|abrigo|parka|chubasquero' then 'paseo'
  when nombre ~* 'bufanda|gorr|botella|taza|llavero|bal[oó]n|pin' then 'accesorios'
  else 'otros' end;

create or replace function public.retuerto_portal_tienda()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_familia uuid := retuerto.exigir_familia();
begin
  return jsonb_build_object(
    'productos', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nombre', p.nombre, 'categoria', p.categoria, 'descripcion', p.descripcion, 'precio_centimos', p.precio_centimos,
                    'tallas', p.tallas, 'personalizable', p.personalizable, 'agotado', p.stock is not null and p.stock = 0) order by p.orden, p.nombre), '[]')
                    from retuerto.tienda_productos p where p.activo),
    'pedidos', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'estado', o.estado, 'total_centimos', o.total_centimos, 'created_at', o.created_at,
                  'jugador', j.nombre,
                  'lineas', (select coalesce(jsonb_agg(jsonb_build_object('nombre', l.nombre, 'talla', l.talla, 'cantidad', l.cantidad, 'personalizacion', l.personalizacion)), '[]')
                               from retuerto.tienda_lineas l where l.pedido_id = o.id)) order by o.created_at desc), '[]')
                  from retuerto.tienda_pedidos o left join retuerto.jugadores j on j.id = o.jugador_id where o.familia_id = v_familia));
end;
$$;
