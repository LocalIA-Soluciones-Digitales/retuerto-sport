-- =============================================================================
-- SD Retuerto Sport — El Registro de cambios cubre también equipos, eventos, anuncios,
--   documentación, reservas de instalaciones y tienda (productos y pedidos).
--   Las notas de documentos y pedidos no se copian: pueden llevar datos personales o de salud.
-- =============================================================================

update retuerto.recursos set ocultar_auditoria = array['notas'] where tabla in ('documentos', 'tienda_pedidos');

create trigger equipos_auditoria after insert or update or delete on retuerto.equipos for each row execute function retuerto.auditar();
create trigger eventos_auditoria after insert or update or delete on retuerto.eventos for each row execute function retuerto.auditar();
create trigger avisos_auditoria after insert or update or delete on retuerto.avisos for each row execute function retuerto.auditar();
create trigger documentos_auditoria after insert or update or delete on retuerto.documentos for each row execute function retuerto.auditar();
create trigger espacio_reservas_auditoria after insert or update or delete on retuerto.espacio_reservas for each row execute function retuerto.auditar();
create trigger tienda_productos_auditoria after insert or update or delete on retuerto.tienda_productos for each row execute function retuerto.auditar();
create trigger tienda_pedidos_auditoria after insert or update or delete on retuerto.tienda_pedidos for each row execute function retuerto.auditar();
