-- Revierte 20270102150000_retuerto_registro_ampliado. Lo ya registrado se conserva.
drop trigger if exists equipos_auditoria on retuerto.equipos;
drop trigger if exists eventos_auditoria on retuerto.eventos;
drop trigger if exists avisos_auditoria on retuerto.avisos;
drop trigger if exists documentos_auditoria on retuerto.documentos;
drop trigger if exists espacio_reservas_auditoria on retuerto.espacio_reservas;
drop trigger if exists tienda_productos_auditoria on retuerto.tienda_productos;
drop trigger if exists tienda_pedidos_auditoria on retuerto.tienda_pedidos;
update retuerto.recursos set ocultar_auditoria = '{}' where tabla in ('documentos', 'tienda_pedidos');
