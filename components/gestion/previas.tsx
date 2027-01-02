'use client';

import Image from 'next/image';
import { IconoProducto } from './icono-producto';
import { Image as SinLogo, MapPin, Pin } from 'lucide-react';
import type { Opciones } from '@/lib/gestion/datos';
import { euros, fecha, madridAIso } from '@/lib/gestion/formato';
import { categoriaTienda } from '@/lib/gestion/tienda';
import type { Borrador } from './campos';
import { Fotos } from '../galeria';
import { renderMarkdown } from '@/lib/announcements';
import { urlsFotos } from '@/lib/gestion/imagen';
import noticia from './club/noticias.module.css';
import { conColor } from './color';
import k from './kit.module.css';
import { enLaWeb } from './resumenes';

export const TIPO_EVENTO: Record<string, [string, string]> = {
  campus: ['Campus', '#157a43'], torneo: ['Torneo', '#b4102f'], viaje: ['Viaje', '#0e7f8c'], social: ['Social', '#7c3aed'], formacion: ['Formación', '#1763c6'], otro: ['Evento', '#c05a00'],
};
const dia = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric' });
const mes = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', month: 'short' });
const semana = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', weekday: 'short' });
const horas = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false });

/** Hoja de calendario con el día. */
export function Hoja({ iso }: { iso: string | null }) {
  const d = iso ? new Date(iso) : null;
  return <span className={k.hoja}><small>{d ? mes.format(d).replace('.', '') : 'mes'}</small><b>{d ? dia.format(d) : '–'}</b><small>{d ? semana.format(d).replace('.', '') : 'día'}</small></span>;
}
/** «10:00 – 14:00» el mismo día; con las dos fechas si dura varios. */
export function cuandoEs(inicio: string, fin: string | null) {
  const a = new Date(inicio), h = horas.format(a);
  if (!fin) return `${h} h`;
  const z = new Date(fin), corto = (d: Date) => `${dia.format(d)} ${mes.format(d).replace('.', '')}`;
  return corto(a) === corto(z) ? `${h} – ${horas.format(z)} h` : `${corto(a)} – ${corto(z)} · desde las ${h} h`;
}

/** Logo que sale en la web pública o, si no hay, las iniciales. */
export function LogoPatrocinador({ nombre }: { nombre: string }) {
  const w = enLaWeb(nombre);
  return <span className={k.logo}>{w ? <Image src={w.logo} alt={`Logo de ${w.name}`} width={220} height={90} unoptimized />
    : nombre.trim() ? <b aria-hidden>{nombre.trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase()}</b> : <SinLogo size={30} aria-hidden />}</span>;
}

const centimos = (v: unknown) => {
  const n = Number(String(v ?? '').replace(/\s|€/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  return Number.isFinite(n) && String(v ?? '').trim() ? Math.round(n * 100) : null;
};
const txt = (v: unknown) => String(v ?? '').trim();
interface P { b: Borrador; opciones: Opciones }

function PreviaSorteo({ b }: P) {
  const precio = centimos(b.precio_centimos), juega = centimos(b.juega_centimos), uds = Number(b.unidades_total) || 0;
  const gana = precio !== null && juega !== null ? precio - juega : null, num = txt(b.numero).padEnd(5, '·').slice(0, 5);
  return <div className={k.boleto} style={conColor('#b4102f')}>
    <strong>{txt(b.nombre) || 'Nombre del sorteo'}</strong>
    <span className={k.bolas} role="img" aria-label={`Número ${txt(b.numero) || 'sin escribir'}`}>{[...num].map((c, i) => <i key={i} data-falta={c === '·' || undefined}>{c === '·' ? '' : c}</i>)}</span>
    <span>{b.fecha_sorteo ? fecha(txt(b.fecha_sorteo)) : 'Sin fecha'} · {b.formato === 'decimo' ? 'décimo' : 'participación'} a <b>{precio === null ? '—' : euros(precio)}</b></span>
    <dl className={k.cuentas}>
      <div><dt>Gana el club por unidad</dt><dd data-mal={gana !== null && gana < 0 ? '' : undefined}>{gana === null ? '—' : euros(gana)}</dd></div>
      <div><dt>Si se vende todo</dt><dd>{gana === null || !uds ? '—' : euros(gana * uds)}</dd></div>
      <div><dt>Cuesta comprarlo</dt><dd>{juega === null || !uds ? '—' : euros(juega * uds)}</dd></div>
    </dl>
    {gana !== null && gana < 0 && <p className={k.ojo}>Se vende por menos de lo que juega.</p>}
  </div>;
}

function PreviaEvento({ b, opciones }: P) {
  const [nombre, color] = TIPO_EVENTO[txt(b.tipo)] ?? TIPO_EVENTO.otro!, precio = centimos(b.precio_centimos) ?? 0;
  const inicio = b.inicio ? madridAIso(txt(b.inicio)) : null, fin = b.fin ? madridAIso(txt(b.fin)) : null, equipos = b.equipo_ids as string[];
  return <div className={k.tarjeta} style={conColor(color)}>
    <div className={k.eventoCab}><Hoja iso={inicio} /><div><span className={k.etiqueta}>{nombre}</span><h3>{txt(b.titulo) || 'Título del evento'}</h3><p>{inicio ? cuandoEs(inicio, fin) : 'Elige cuándo empieza'}</p></div></div>
    {txt(b.lugar) && <p className={k.linea}><MapPin size={15} aria-hidden />{txt(b.lugar)}</p>}
    {txt(b.descripcion) && <p className={k.parrafo}>{txt(b.descripcion)}</p>}
    <p className={k.datos}><b>{precio ? euros(precio) : 'Gratis'}</b><span>{b.plazas ? `${txt(b.plazas)} plazas` : 'Sin límite de plazas'}</span></p>
    <p className={k.parrafo}>{equipos.length ? `Solo ${equipos.map(e => opciones.equipos?.find(o => o.id === e)?.label ?? '').filter(Boolean).join(', ')}` : 'Para todos los equipos'}</p>
    <span className={k.falso} data-off={!b.publicado || !b.inscripcion_abierta || undefined}>{!b.publicado ? 'Oculto para las familias' : b.inscripcion_abierta ? 'Apuntar a un jugador' : 'Inscripción cerrada'}</span>
  </div>;
}

function PreviaAviso({ b, opciones }: P) {
  const color = b.destino === 'equipo' ? '#1763c6' : b.destino === 'staff' ? '#64748b' : '#b4102f';
  return <div className={k.tarjeta} style={conColor(color)}>
    <p className={k.datos}><span className={k.etiqueta}>{b.destino === 'equipo' ? opciones.equipos?.find(e => e.id === b.equipo_id)?.label ?? 'Elige el equipo' : b.destino === 'staff' ? 'Solo staff' : 'Todas las familias'}</span>{b.fijado && <Pin size={15} aria-label="Fijado" />}</p>
    <h3>{txt(b.titulo) || 'Título del anuncio'}</h3>
    <Fotos urls={urlsFotos('avisos', b.imagenes)} titulo={txt(b.titulo) || 'Anuncio'} fija />
    <p className={k.parrafo}>{txt(b.cuerpo) || 'Aquí se leerá el texto.'}</p>
    <small className={k.nota}>{b.publicado ? b.caduca ? `Se ve hasta el ${fecha(txt(b.caduca))}` : 'Se ve hasta que lo quites' : 'Guardado sin publicar'}</small>
  </div>;
}

function PreviaNoticia({ b }: P) {
  const fotos = urlsFotos('noticias', b.fotos), portada = fotos[0] ?? (txt(b.foto_web) || null), cuerpo = txt(b.cuerpo);
  return <div className={k.tarjeta} style={conColor('#b4102f')}>
    {portada && <Fotos urls={[portada]} titulo={txt(b.titulo) || 'Noticia'} fija />}
    <p className={k.datos}><span className={k.etiqueta}>{txt(b.categoria) || 'Club'}</span>{b.destacada && <Pin size={15} aria-label="Destacada" />}</p>
    <h3 className={noticia.titular}>{txt(b.titulo) || 'Título de la noticia'}</h3>
    <p className={k.parrafo}>{txt(b.resumen) || (cuerpo ? '' : 'Aquí se leerá el resumen.')}</p>
    {cuerpo && <div className={noticia.texto} dangerouslySetInnerHTML={{ __html: renderMarkdown(cuerpo) }} />}
    {fotos.length > 1 && <Fotos urls={fotos.slice(1)} titulo="Más fotos" fija />}
    <small className={k.nota}>{b.publicada ? b.fecha ? `Con fecha ${fecha(txt(b.fecha))}` : 'Elige la fecha' : 'Borrador: no se ve en la web'}</small>
  </div>;
}

function PreviaProducto({ b }: P) {
  const precio = centimos(b.precio_centimos), tallas = b.tallas as string[], cat = b.categoria ? categoriaTienda(b.categoria) : null;
  return <div className={k.tarjeta} style={conColor(cat?.color ?? '#7c3aed')}>
    <span className={k.foto}><IconoProducto nombre={txt(b.nombre)} categoria={b.categoria} /></span>
    <p className={k.datos}><strong>{txt(b.nombre) || 'Nombre del producto'}</strong><b>{precio === null ? '—' : euros(precio)}</b></p>
    {cat && <span className={k.etiqueta}>{cat.nombre}</span>}
    {txt(b.descripcion) && <p className={k.parrafo}>{txt(b.descripcion)}</p>}
    <span className={k.tallas}>{tallas.length ? tallas.map(t => <i key={t}>{t}</i>) : <i>Talla única</i>}</span>
    <small className={k.nota}>{txt(b.stock) ? `Quedan ${txt(b.stock)}` : 'Bajo pedido'}{b.personalizable ? ' · con nombre o dorsal' : ''}</small>
    <span className={k.falso} data-off={!b.activo || undefined}>{b.activo ? 'Pedir' : 'No está a la venta'}</span>
  </div>;
}

function PreviaPatrocinador({ b }: P) {
  const importe = centimos(b.importe_centimos), w = enLaWeb(txt(b.nombre));
  return <div className={k.tarjeta} style={conColor('#157a43')}>
    <LogoPatrocinador nombre={txt(b.nombre)} />
    <p className={k.datos}><strong>{txt(b.nombre) || 'Nombre de la empresa'}</strong><b>{importe ? euros(importe) : '—'}</b></p>
    <small className={k.nota}>{b.inicio || b.fin ? `${b.inicio ? fecha(txt(b.inicio)) : '…'} – ${b.fin ? fecha(txt(b.fin)) : 'sin fecha de fin'}` : 'Sin fechas'}</small>
    {txt(b.contraprestaciones) && <p className={k.parrafo}>{txt(b.contraprestaciones)}</p>}
    <small className={k.nota}>{w ? 'Su logo ya sale en la web pública.' : 'Su logo todavía no está en la web pública.'}</small>
  </div>;
}

/** Formularios que enseñan cómo va a quedar lo que se está escribiendo. */
export const PREVIAS: Record<string, ((p: P) => React.ReactNode) | undefined> = {
  loteria_sorteos: PreviaSorteo, eventos: PreviaEvento, avisos: PreviaAviso, noticias: PreviaNoticia, tienda_productos: PreviaProducto, patrocinadores: PreviaPatrocinador,
};
