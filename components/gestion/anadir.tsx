'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, X } from 'lucide-react';
import { accion } from '@/lib/gestion/acciones';
import type { Opcion, Opciones } from '@/lib/gestion/datos';
import { diaMadrid } from '@/lib/gestion/formato';
import { recurso, refsDe, type ClaveRecurso } from '@/lib/gestion/recursos';
import { conColor } from './color';
import { Formulario } from './formulario';
import fm from './formulario.module.css';
import k from './kit.module.css';
import { presentacionDe } from './presentacion';
import ui from './ui.module.css';

/** Lo que más se añade: qué es, para qué y adónde se va al guardarlo. */
const COSAS = [
  ['loteria_sorteos', 'Sorteo de lotería', 'Número, precio y unidades', '/gestion/loteria?tab=sorteos'],
  ['avisos', 'Anuncio', 'Para familias, equipo o staff', '/gestion/avisos'],
  ['noticias', 'Noticia de la web', 'La ve cualquiera en la portada', '/gestion/noticias'],
  ['eventos', 'Evento o campus', 'Campus, torneo, viaje, cena…', '/gestion/eventos'],
  ['turnos', 'Turno de voluntariado', 'Cantina, mesa, taquilla…', '/gestion/voluntarios'],
  ['tienda_productos', 'Producto de la tienda', 'Precio, tallas y existencias', '/gestion/tienda?tab=productos'],
  ['patrocinadores', 'Patrocinador', 'Empresa y acuerdo', '/gestion/patrocinio'],
  ['equipos', 'Equipo', 'Nombre, categoría y temporada', '/gestion/equipos'],
  ['jugadores', 'Jugador', 'Ficha, equipo y familia', '/gestion/jugadores'],
  ['familias', 'Familia', 'Contacto y socios', '/gestion/familias'],
  ['espacios', 'Campo o sala', 'Para reservar por horas', '/gestion/instalaciones'],
  ['material', 'Material', 'Cantidad y dónde está', '/gestion/material'],
  ['movimientos', 'Gasto o ingreso', 'Un apunte de contabilidad', '/gestion/contabilidad?tab=movimientos'],
] as const satisfies readonly (readonly [ClaveRecurso, string, string, string])[];
export type Anadible = (typeof COSAS)[number][0];

/** Botón «Añadir» del inicio: se elige qué y se rellena su ficha sin buscar la sección. */
export function AnadirRapido({ puede }: { puede: string[] }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [elegida, setElegida] = useState<{ clave: ClaveRecurso; ir: string; opciones: Opciones } | null>(null);
  const [error, setError] = useState('');
  const [cargando, cargar] = useTransition();
  useEffect(() => {
    if (!abierto) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [abierto]);

  const cosas = COSAS.filter(([c]) => puede.includes(c));
  if (!cosas.length) return null;
  const elegir = (clave: ClaveRecurso, ir: string) => cargar(async () => {
    setError('');
    const listas = await Promise.all(refsDe(recurso(clave)).map(async t => [t, await accion<Opcion[]>('retuerto_admin_opciones', { p_tabla: t })] as const));
    const fallo = listas.find(([, r]) => !r.ok);
    if (fallo) return setError(fallo[1].error ?? 'No se ha podido abrir. Inténtalo de nuevo.');
    setElegida({ clave, ir, opciones: Object.fromEntries(listas.map(([t, r]) => [t, r.data ?? []])) });
    setAbierto(false);
  });
  return <>
    <button type="button" className={ui.btn} onClick={() => { setError(''); setAbierto(true); }}><Plus size={17} aria-hidden />Añadir</button>
    {abierto && <div className={fm.fondo} onMouseDown={e => { if (e.target === e.currentTarget) setAbierto(false); }}>
      <div className={fm.ficha} role="dialog" aria-modal="true" aria-label="Qué quieres añadir" style={conColor('#b4102f')}>
        <header className={fm.cab}><span className={fm.icono}><Plus size={24} aria-hidden /></span><div><h2>¿Qué quieres añadir?</h2></div>
          <button type="button" className={fm.cerrar} onClick={() => setAbierto(false)} aria-label="Cerrar"><X size={20} aria-hidden /></button></header>
        <div className={fm.cuerpo}>{error && <p className={ui.alert} role="alert" style={{ marginBottom: 12 }}>{error}</p>}
          <div className={k.cosas} aria-busy={cargando}>{cosas.map(([clave, titulo, nota, ir], i) => { const p = presentacionDe(clave); return <button key={clave} type="button" autoFocus={i === 0} disabled={cargando} style={conColor(p.color)} onClick={() => elegir(clave, ir)}>
            <span><p.Icono size={22} aria-hidden /></span><b>{titulo}</b><small>{nota}</small></button>; })}</div></div>
      </div>
    </div>}
    {elegida && <Formulario recurso={recurso(elegida.clave)} fila={null} fijos={elegida.clave === 'noticias' ? { fecha: diaMadrid() } : undefined} opciones={elegida.opciones} puedeEscribir cerrar={() => setElegida(null)}
      guardado={() => { const { ir } = elegida; setElegida(null); router.push(ir); router.refresh(); }} />}
  </>;
}
