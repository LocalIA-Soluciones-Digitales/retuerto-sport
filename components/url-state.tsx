'use client';

import { useSearchParams } from 'next/navigation';
import type { ComponentProps } from 'react';
import { Compare } from './compare';
import { Fixtures } from './filters';

/*
 * Las páginas de sección son estáticas (se regeneran cada hora). Los filtros de la dirección
 * (?estado=resultados&equipo=…, ?j=…) se leen aquí, en el navegador, dentro de un <Suspense>:
 * así la página no tiene que renderizarse en el servidor en cada visita.
 */

type FixturesProps = Omit<ComponentProps<typeof Fixtures>, 'initialResults' | 'initialTeam' | 'initialCategory' | 'initialWhere'>;
export function FixturesFromUrl(props: FixturesProps) {
  const query = useSearchParams();
  const initialResults = query.get('estado') === 'resultados';
  const initialTeam = query.get('equipo') ?? '';
  const initialCategory = query.get('categoria') ?? '';
  const campo = query.get('campo');
  const initialWhere = campo === 'casa' ? 'home' : campo === 'fuera' ? 'away' : '';
  return <Fixtures key={`${initialResults}-${initialTeam}-${initialCategory}-${initialWhere}`} {...props}
    initialResults={initialResults} initialTeam={initialTeam} initialCategory={initialCategory} initialWhere={initialWhere} />;
}

type CompareProps = Omit<ComponentProps<typeof Compare>, 'initial'>;
export function CompareFromUrl(props: CompareProps) {
  const initial = (useSearchParams().get('j') ?? '').split(',').filter(Boolean);
  return <Compare key={initial.join(',')} {...props} initial={initial} />;
}
