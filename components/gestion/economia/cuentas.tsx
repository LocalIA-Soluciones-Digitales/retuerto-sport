'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Pencil, Plus } from 'lucide-react';
import { euros } from '@/lib/gestion/formato';
import { RECURSOS } from '@/lib/gestion/recursos';
import { Sparkline } from '../inicio/graficos';
import { conColor } from '../listas';
import ls from '../listas.module.css';
import { Formulario } from '../formulario';
import ui from '../ui.module.css';
import { conSigno, mesCorto, type Apunte } from './apuntes';
import { cuentaDe } from './iconos';
import type { CuentaFila } from './movimientos';
import pn from './panel.module.css';
import s from './contabilidad.module.css';

export interface CuentaResumen { fila: CuentaFila; saldo: number | null; entra: number; sale: number; sinConciliar: number; apuntes: number; tendencia: number[]; ultimos: Apunte[] }

/** Cuentas del club: saldo de hoy, evolución de la temporada y últimos apuntes de cada una. */
export function Cuentas({ cuentas, puedeEscribir, temporada }: { cuentas: CuentaResumen[]; puedeEscribir: boolean; temporada: string }) {
  const router = useRouter();
  const [edicion, setEdicion] = useState<CuentaFila | 'nueva' | null>(null);
  const total = cuentas.reduce((t, c) => t + (c.saldo ?? 0), 0);
  const positivas = cuentas.filter(c => (c.saldo ?? 0) > 0);

  return <>
    <section className={s.totalCuentas}>
      <div><span className={pn.kpiLabel}>Dinero del club, hoy</span><strong>{euros(total)}</strong></div>
      {positivas.length > 1 && <div className={s.reparto}>
        <span className={ls.pista} role="img" aria-label="Reparto del saldo por cuenta">{positivas.map(c => <i key={c.fila.id} style={{ flexGrow: c.saldo!, background: cuentaDe(c.fila.tipo).color }} />)}</span>
        <ul>{positivas.map(c => <li key={c.fila.id}><i style={{ background: cuentaDe(c.fila.tipo).color }} />{c.fila.nombre} <b>{Math.round((c.saldo! / positivas.reduce((t, x) => t + x.saldo!, 0)) * 100)} %</b></li>)}</ul>
      </div>}
      {puedeEscribir && <button type="button" className={ui.btn} onClick={() => setEdicion('nueva')}><Plus size={16} aria-hidden /> Añadir cuenta</button>}
    </section>

    {!cuentas.length ? <p className={ui.empty}>No hay cuentas. Añade la del banco y la caja de efectivo para empezar.</p> :
      <ul className={s.cuentas}>{cuentas.map(({ fila: c, saldo, entra, sale, sinConciliar, apuntes, tendencia, ultimos }) => {
        const t = cuentaDe(c.tipo);
        return <li key={c.id} className={s.cuenta} style={conColor(t.color)} data-inactiva={!c.activa || undefined}>
          <header><span className={ls.icono}><t.Icono size={19} aria-hidden /></span><span className={ls.texto}><strong>{c.nombre}</strong><small>{t.nombre}{!c.activa && ' · inactiva'}</small></span>
            {puedeEscribir && <button type="button" className={ls.botonIcono} onClick={() => setEdicion(c)} aria-label={`Editar ${c.nombre}`}><Pencil size={15} aria-hidden /></button>}</header>
          <div className={s.saldo}><strong className={(saldo ?? 0) < 0 ? ls.menos : undefined}>{euros(saldo)}</strong><small>Empezó con {euros(c.saldo_inicial_centimos)}</small>
            {tendencia.length > 1 && <Sparkline valores={tendencia} etiqueta={`Saldo de ${euros(tendencia[0]!)} a ${euros(tendencia.at(-1)!)} en ${temporada}`} />}</div>
          <dl className={s.flujo}><div><dt><ArrowDownLeft size={14} aria-hidden />Ha entrado</dt><dd className={ls.mas}>{euros(entra)}</dd></div><div><dt><ArrowUpRight size={14} aria-hidden />Ha salido</dt><dd className={ls.menos}>{euros(sale)}</dd></div>
            <div><dt>Sin conciliar</dt><dd>{sinConciliar}</dd></div></dl>
          <div className={s.ultimos}><p>Últimos apuntes</p>
            {ultimos.length ? <ul>{ultimos.map(a => <li key={a.id}><small>{Number(a.fecha.slice(8))} {mesCorto(a.fecha)}</small><span>{a.concepto}</span><b className={a.tipo === 'ingreso' ? ls.mas : ls.menos}>{a.tipo === 'ingreso' ? '+' : ''}{euros(conSigno(a))}</b></li>)}</ul> : <p className={s.nada}>Sin movimientos en {temporada}.</p>}</div>
          {apuntes > 0 && <Link href={`/gestion/contabilidad?tab=movimientos&t=${temporada}&cuenta=${c.id}`} className={s.verTodos}>Ver los {apuntes} apuntes <ArrowRight size={15} aria-hidden /></Link>}
        </li>;
      })}</ul>}

    {edicion && <Formulario recurso={RECURSOS.cuentas} fila={edicion === 'nueva' ? null : edicion} opciones={{}} puedeEscribir={puedeEscribir}
      cerrar={() => setEdicion(null)} guardado={() => { setEdicion(null); router.refresh(); }} />}
  </>;
}
