'use client';

import { useSyncExternalStore } from 'react';
import type { ComponentProps } from 'react';
import { Compare } from './compare';
import { Fixtures } from './filters';

/*
 * Las páginas de sección son estáticas (se regeneran cada hora). Los filtros de la dirección
 * (?estado=resultados&equipo=…, ?j=…) se leen aquí, en el navegador.
 *
 * Se leen con useSyncExternalStore y no con useSearchParams: useSearchParams obliga a envolver
 * la página en <Suspense> con un fallback, y al hidratar React tira ese fallback y monta el
 * componente otra vez desde cero (en /partidos, cientos de nodos). Así hay un solo árbol: en el
 * servidor y en la hidratación se pinta sin filtros, y solo si la dirección trae filtros se
 * vuelve a montar con ellos. Los filtros que se cambian después los guarda el propio componente
 * en la dirección con history.replaceState, sin pasar por aquí.
 */
const noop = () => () => {};
const useQuery = () => new URLSearchParams(useSyncExternalStore(noop, () => window.location.search, () => ''));

type FixturesProps = Omit<ComponentProps<typeof Fixtures>, 'initialResults' | 'initialTeam' | 'initialCategory' | 'initialWhere'>;
export function FixturesFromUrl(props: FixturesProps) {
  const query = useQuery();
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
  const initial = (useQuery().get('j') ?? '').split(',').filter(Boolean);
  return <Compare key={initial.join(',')} {...props} initial={initial} />;
}
