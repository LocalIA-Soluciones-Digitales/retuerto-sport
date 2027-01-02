-- Revierte 20270102180000_retuerto_noticias.sql. Se pierden las noticias y sus fotos.
drop function if exists public.retuerto_noticias_foto_subir(text);
drop function if exists public.retuerto_noticias_foto(uuid);
drop function if exists public.retuerto_servicio_noticias();
drop function if exists public.retuerto_servicio_noticia_foto(uuid);
drop table if exists retuerto.noticia_fotos;
drop table if exists retuerto.noticias;
drop function if exists retuerto.noticia_preparar();
drop function if exists retuerto.noticia_unir_fotos();
delete from retuerto.recursos where tabla in ('noticias', 'noticia_fotos');
