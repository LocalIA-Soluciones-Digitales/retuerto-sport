'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Standings } from './content';
import { MatchWeeks } from './match-tile';
import { MatchCalendar } from './match-calendar';
import { addDays, dayKey, weekStart } from '../lib/calendar-dates';
import { byDate, isFinished, isUpcoming, undated } from '../lib/schedule';
import styles from './fixtures.module.css';
import type { Category, Competition, Match, Season, Table, Team } from '../lib/models';

const PAGE = 24;

export function Fixtures({ matches, teams, categories, initialResults, initialTeam = '', initialCategory = '', initialWhere = '' }: {
  matches: Match[]; teams: Team[]; categories: Category[]; initialResults: boolean; initialTeam?: string; initialCategory?: string; initialWhere?: string;
}) {
  const knownTeam = teams.some(item => item.id === initialTeam) ? initialTeam : '';
  const [mode, setMode] = useState(initialResults ? 'results' : 'upcoming');
  const [category, setCategory] = useState(() => teams.find(item => item.id === knownTeam)?.categoryId ?? (categories.some(item => item.id === initialCategory) ? initialCategory : ''));
  const [team, setTeam] = useState(knownTeam);
  const [where, setWhere] = useState(initialWhere === 'home' || initialWhere === 'away' ? initialWhere : '');
  // Los filtros se reflejan en la dirección para poder compartir o guardar «la agenda de mi equipo».
  // No en el primer render: la dirección ya es la de entrada y no hay que reescribirla.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const params = new URLSearchParams();
    if (mode === 'results') params.set('estado', 'resultados');
    if (team) params.set('equipo', team); else if (category) params.set('categoria', category);
    if (where) params.set('campo', where === 'home' ? 'casa' : 'fuera');
    const query = params.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  }, [mode, team, category, where]);
  const [day, setDay] = useState<string | null>(null);
  const [range, setRange] = useState<'day' | 'week'>('week');
  const [showCalendar, setShowCalendar] = useState(false);
  const [today] = useState(() => dayKey(new Date().toISOString()));
  const [now] = useState(() => Date.now());
  // Próximos: por jugar, o sin fecha todavía. Resultados: todo lo demás (jugados, con o sin marcador publicado, y aplazados ya pasados).
  // Así ningún partido queda fuera de las dos vistas y ninguno ya pasado aparece como «próximo».
  const inUpcoming = (match: Match) => isUpcoming(match, now) || undated(match);
  const inResults = (match: Match) => isFinished(match) || !inUpcoming(match);

  const eligible = teams.filter(item => !category || item.categoryId === category);
  const filtered = matches.filter(match => eligible.some(item => item.id === match.teamId) && (!team || team === match.teamId) && (!where || match.clubSide === where));
  const counts = new Map<string, number>();
  for (const match of filtered) if (match.date) { const key = dayKey(match.date); counts.set(key, (counts.get(key) ?? 0) + 1); }

  // Con una fecha elegida se ven todos los partidos de ese día o semana, jugados o no.
  const from = day ? (range === 'day' ? day : weekStart(day)) : null;
  const to = from ? addDays(from, range === 'day' ? 0 : 6) : null;
  const visible = (from && to
    ? filtered.filter(match => match.date && dayKey(match.date) >= from && dayKey(match.date) <= to).sort(byDate)
    : filtered.filter(match => mode === 'results' ? inResults(match) : inUpcoming(match))
      .sort((a, b) => mode === 'results' ? byDate(b, a) : byDate(a, b)));
  // Se pintan por tandas: con todos los equipos son cientos de tarjetas y el móvil tarda en responder.
  const filterKey = [mode, category, team, where, day, range].join('|');
  const [more, setMore] = useState({ key: filterKey, count: PAGE });
  const limit = more.key === filterKey ? more.count : PAGE;
  const shown = visible.slice(0, limit);

  const label = (key: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { ...options, timeZone: 'UTC' }).format(new Date(`${key}T12:00:00Z`));
  const rangeTitle = from && to && (range === 'day'
    ? label(from, { weekday: 'long', day: 'numeric', month: 'long' })
    : `Semana del ${label(from, { day: 'numeric', month: from.slice(5, 7) === to.slice(5, 7) ? undefined : 'long' })} al ${label(to, { day: 'numeric', month: 'long' })}`);
  const pick = (key: string) => { setDay(key); setShowCalendar(false); };

  return <div className={styles.layout}>
    <aside className={styles.aside}>
      <button type="button" className={styles.toggle} aria-expanded={showCalendar} onClick={() => setShowCalendar(open => !open)}>
        <CalendarDays size={18} aria-hidden /> {rangeTitle ? <span className={styles.toggleRange}>{rangeTitle}</span> : 'Buscar por fecha'}
      </button>
      <div className={showCalendar ? `${styles.panel} ${styles.open}` : styles.panel}>
        <div className={styles.range} role="group" aria-label="Mostrar">
          <button type="button" aria-pressed={range === 'day'} onClick={() => setRange('day')}>Día</button>
          <button type="button" aria-pressed={range === 'week'} onClick={() => setRange('week')}>Semana</button>
        </div>
        <MatchCalendar key={day ?? 'none'} counts={counts} selected={day} range={range} today={today} onSelect={pick} />
        <div className={styles.quick}>
          <button type="button" onClick={() => pick(today)}>Hoy</button>
          {day && <button type="button" onClick={() => setDay(null)}>Quitar fecha</button>}
        </div>
      </div>
    </aside>

    <div className={styles.content}>
      {rangeTitle
        ? <div className={styles.rangeBar}>
          <button type="button" onClick={() => setDay(addDays(from!, range === 'day' ? -1 : -7))} aria-label={range === 'day' ? 'Día anterior' : 'Semana anterior'}><ChevronLeft size={18} aria-hidden /></button>
          <h2>{rangeTitle}</h2>
          <button type="button" onClick={() => setDay(addDays(from!, range === 'day' ? 1 : 7))} aria-label={range === 'day' ? 'Día siguiente' : 'Semana siguiente'}><ChevronRight size={18} aria-hidden /></button>
          <button type="button" className={styles.clear} onClick={() => setDay(null)}><X size={15} aria-hidden /> Ver todos</button>
        </div>
        : <div className="segmented" aria-label="Tipo de partido" role="group">
          <button aria-pressed={mode === 'upcoming'} onClick={() => setMode('upcoming')}>Próximos</button>
          <button aria-pressed={mode === 'results'} onClick={() => setMode('results')}>Resultados</button>
        </div>}
      <div className={styles.pills} role="group" aria-label="Categoría">
        {[{ id: '', name: 'Todas' }, ...categories].map(item => <button key={item.id || 'all'} type="button" aria-pressed={category === item.id}
          onClick={() => { setCategory(item.id); setTeam(''); }}>{item.name}</button>)}
      </div>
      <div className="filters">
        <label>Equipo<select value={team} onChange={event => setTeam(event.target.value)}><option value="">Todos</option>{eligible.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Campo<select value={where} onChange={event => setWhere(event.target.value)}><option value="">Casa y fuera</option><option value="home">En casa</option><option value="away">Fuera</option></select></label>
      </div>
      {from && !visible.length
        ? <p className="empty">No hay partidos {range === 'day' ? 'ese día' : 'esa semana'}. Prueba con otra fecha en el calendario.</p>
        : !from && !visible.length
          ? <p className="empty">{mode === 'results'
            ? 'Todavía no hay resultados para esta selección.'
            : 'No hay próximos partidos publicados para esta selección. La federación suele publicar los horarios a mitad de semana.'}</p>
          : <>
            <MatchWeeks matches={shown} teams={teams} categories={categories} today={today} newestFirst={!from && mode === 'results'} />
            {visible.length > shown.length && <p className={styles.more}>
              <button type="button" className="button" onClick={() => setMore({ key: filterKey, count: limit + PAGE })}>
                Ver más partidos <span className={styles.moreCount}>({visible.length - shown.length} más)</span>
              </button>
            </p>}
          </>}
    </div>
  </div>;
}

export function LeagueFilter({ competitions, tables, teams, seasons }: { competitions: Competition[]; tables: Table[]; teams: Team[]; seasons: Season[] }) {
  const withTable = teams.filter(team => tables.some(table => table.competitionId === team.competitionId && table.rows.length));
  const [teamId, setTeamId] = useState(withTable[0]?.id ?? '');
  const team = withTable.find(item => item.id === teamId);
  const competition = competitions.find(item => item.id === team?.competitionId);
  const caption = competition ? [competition.name, competition.groupName, seasons.find(season => season.id === competition.seasonId)?.name].filter(Boolean).join(' · ') : 'Clasificación';
  if (!withTable.length) return <div className="empty">
    <p><strong>Las clasificaciones todavía no se han cargado.</strong> Se descargan de la Federación Vizcaína de Fútbol poco a poco para no saturar su web, y aparecerán aquí solas.</p>
    <p>Mientras tanto puedes consultarlas en la <a className="external" href="https://www.fvf-bff.eus/pnfg/NPcd/NFG_CmpJornada?cod_primaria=1000120">web de la federación</a> o ver los resultados de cada equipo en <Link href="/equipos">Equipos</Link>.</p>
  </div>;
  return <>
    <div className="filters single">
      <label>Equipo<select value={teamId} onChange={event => setTeamId(event.target.value)}>{withTable.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    </div>
    <Standings caption={caption} rows={tables.find(table => table.competitionId === team?.competitionId)?.rows ?? []} />
  </>;
}
