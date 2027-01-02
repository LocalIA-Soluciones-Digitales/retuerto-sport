'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { MatchWeeks } from './match-tile';
import { MatchCalendar } from './match-calendar';
import { FixturesHero } from './fixtures-hero';
import { useNow } from './use-now';
import { TeamPicker } from './team-picker';
import { WherePicker } from './where-picker';
import { addDays, dayKey } from '../lib/calendar-dates';
import { byDate, isFinished, isNext, isUpcoming, undated, withLiveStatus } from '../lib/schedule';
import styles from './fixtures.module.css';
import type { Category, Match, Team } from '../lib/models';
import type { TeamGroup } from '../lib/team-groups';

const PAGE = 24;

export function Fixtures({ title, description, photo, groups, matches: saved, teams, categories, initialResults, initialTeam = '', initialCategory = '', initialWhere = '', renderedAt }: {
  title: string; description: string; photo: string | null; groups: TeamGroup[]; matches: Match[]; teams: Team[]; categories: Category[]; initialResults: boolean; initialTeam?: string; initialCategory?: string; initialWhere?: string; renderedAt: number;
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
  const [showCalendar, setShowCalendar] = useState(false);
  const now = useNow(renderedAt);
  const today = dayKey(new Date(now).toISOString());
  // La página se guarda en caché hasta una hora: el estado se recalcula con la hora de quien la abre, para que
  // un partido ya jugado salga como «Sin resultado» y no con su hora, como si estuviera por jugar.
  const matches = useMemo(() => withLiveStatus(saved, now), [saved, now]);
  // Próximos: por jugar, o sin fecha todavía. Resultados: todo lo demás (jugados, con o sin marcador publicado, y aplazados ya pasados).
  // Así ningún partido queda fuera de las dos vistas y ninguno ya pasado aparece como «próximo».
  const inUpcoming = (match: Match) => isUpcoming(match, now) || undated(match);
  const inResults = (match: Match) => isFinished(match) || !inUpcoming(match);

  const eligible = teams.filter(item => !category || item.categoryId === category);
  const ofTeams = matches.filter(match => eligible.some(item => item.id === match.teamId) && (!team || team === match.teamId));
  const filtered = ofTeams.filter(match => !where || match.clubSide === where);
  const inMode = ofTeams.filter(match => mode === 'results' ? inResults(match) : inUpcoming(match));
  const home = inMode.filter(match => match.clubSide === 'home').length;
  const whereCounts = { '': inMode.length, home, away: inMode.length - home };
  // Próximo partido con fecha de cada equipo, para la lista del filtro.
  const next = new Map<string, Match>();
  for (const match of matches.filter(item => item.date && isNext(item, now)).sort(byDate)) if (!next.has(match.teamId)) next.set(match.teamId, match);
  // Lo que enseña la cabecera sigue a los filtros: el próximo partido o el último resultado de lo elegido.
  const recent = filtered.filter(isFinished).sort((a, b) => byDate(b, a)).slice(0, 5);
  const highlight = mode === 'results' ? recent[0] : filtered.filter(match => match.date && isNext(match, now)).sort(byDate)[0];
  const counts = new Map<string, number>();
  for (const match of filtered) if (match.date) { const key = dayKey(match.date); counts.set(key, (counts.get(key) ?? 0) + 1); }

  // Con un día elegido en el calendario se ven todos los partidos de ese día, jugados o no.
  const from = day;
  const to = day;
  const visible = (from && to
    ? filtered.filter(match => match.date && dayKey(match.date) >= from && dayKey(match.date) <= to).sort(byDate)
    : filtered.filter(match => mode === 'results' ? inResults(match) : inUpcoming(match))
      .sort((a, b) => mode === 'results' ? byDate(b, a) : byDate(a, b)));
  // Se pintan por tandas: con todos los equipos son cientos de tarjetas y el móvil tarda en responder.
  const filterKey = [mode, category, team, where, day].join('|');
  const [more, setMore] = useState({ key: filterKey, count: PAGE });
  const limit = more.key === filterKey ? more.count : PAGE;
  const shown = visible.slice(0, limit);

  const label = (key: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { ...options, timeZone: 'UTC' }).format(new Date(`${key}T12:00:00Z`));
  const rangeTitle = day && label(day, { weekday: 'long', day: 'numeric', month: 'long' });
  const pickCategory = (id: string) => { setCategory(id); setTeam(''); };
  const pickTeam = (id: string) => { setTeam(id); setCategory(teams.find(item => item.id === id)?.categoryId ?? ''); };
  // Elegir pestaña quita la fecha: con un día elegido se ven jugados y por jugar a la vez.
  const pickMode = (next: string) => { setMode(next); setDay(null); };
  const pick = (key: string) => { setDay(key); setShowCalendar(false); };

  return <>
    <FixturesHero title={title} description={description} photo={photo} results={mode === 'results'} match={highlight} recent={recent}
      teamName={teams.find(item => item.id === highlight?.teamId)?.name ?? ''}>
      <button type="button" aria-pressed={!day && mode === 'upcoming'} onClick={() => pickMode('upcoming')}>Próximos</button>
      <button type="button" aria-pressed={!day && mode === 'results'} onClick={() => pickMode('results')}>Resultados</button>
    </FixturesHero>
    <div className={styles.layout}>
    {/* Filtros en una fila: equipo, campo y, en el móvil, el calendario */}
    <div className={styles.bar}>
      <TeamPicker groups={groups} next={next} category={category} team={team} onCategory={pickCategory} onTeam={pickTeam} />
      <WherePicker value={where} counts={whereCounts} onChange={setWhere} />
      <button type="button" className={styles.toggle} aria-expanded={showCalendar} aria-label="Buscar por fecha" title="Buscar por fecha" onClick={() => setShowCalendar(open => !open)}>
        <CalendarDays size={18} aria-hidden />
      </button>
    </div>

    <aside className={styles.aside}>
      <div className={showCalendar ? `${styles.panel} ${styles.open}` : styles.panel}>
        <MatchCalendar key={day ?? 'none'} counts={counts} selected={day} range="day" today={today} onSelect={pick} />
        <div className={styles.quick}>
          <button type="button" onClick={() => pick(today)}>Hoy</button>
          {day && <button type="button" onClick={() => setDay(null)}>Quitar fecha</button>}
        </div>
      </div>
    </aside>

    <div className={styles.content}>
      {rangeTitle && <div className={styles.rangeBar}>
        <button type="button" onClick={() => setDay(addDays(day!, -1))} aria-label="Día anterior"><ChevronLeft size={18} aria-hidden /></button>
        <h2>{rangeTitle}</h2>
        <button type="button" onClick={() => setDay(addDays(day!, 1))} aria-label="Día siguiente"><ChevronRight size={18} aria-hidden /></button>
        <button type="button" className={styles.clear} onClick={() => setDay(null)}><X size={15} aria-hidden /> Ver todos</button>
      </div>}
      {from && !visible.length
        ? <p className="empty">No hay partidos ese día. Prueba con otra fecha en el calendario.</p>
        : !from && !visible.length
          ? <p className="empty">{mode === 'results'
            ? 'Todavía no hay resultados para esta selección.'
            : 'No hay próximos partidos publicados para esta selección. La federación suele publicar los horarios a mitad de semana.'}</p>
          : <>
            <MatchWeeks matches={shown} teams={teams} categories={categories} today={today} now={now} newestFirst={!from && mode === 'results'} />
            {visible.length > shown.length && <p className={styles.more}>
              <button type="button" className="button" onClick={() => setMore({ key: filterKey, count: limit + PAGE })}>
                Ver más partidos <span className={styles.moreCount}>({visible.length - shown.length} más)</span>
              </button>
            </p>}
          </>}
    </div>
    </div>
  </>;
}
