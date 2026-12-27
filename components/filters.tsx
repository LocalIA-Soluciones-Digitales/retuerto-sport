'use client';

import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { MatchWeeks } from './match-tile';
import { MatchCalendar } from './match-calendar';
import { addDays, dayKey } from '../lib/calendar-dates';
import { byDate, isFinished, isUpcoming, undated } from '../lib/schedule';
import styles from './fixtures.module.css';
import type { Category, Match, Team } from '../lib/models';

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
  // El desplegable de equipo sirve también para elegir una categoría entera («cat:<id>»).
  const pickTeam = (value: string) => {
    if (value.startsWith('cat:')) { setCategory(value.slice(4)); setTeam(''); }
    else { setTeam(value); setCategory(value ? teams.find(item => item.id === value)?.categoryId ?? '' : ''); }
  };
  const pick = (key: string) => { setDay(key); setShowCalendar(false); };

  return <div className={styles.layout}>
    {/* Fila de arriba: Próximos/Resultados (o la fecha elegida) y, en el móvil, el botón del calendario */}
    <div className={styles.bar}>
      {rangeTitle
        ? <div className={styles.rangeBar}>
          <button type="button" onClick={() => setDay(addDays(day!, -1))} aria-label="Día anterior"><ChevronLeft size={18} aria-hidden /></button>
          <h2>{rangeTitle}</h2>
          <button type="button" onClick={() => setDay(addDays(day!, 1))} aria-label="Día siguiente"><ChevronRight size={18} aria-hidden /></button>
          <button type="button" className={styles.clear} onClick={() => setDay(null)}><X size={15} aria-hidden /> Ver todos</button>
        </div>
        : <div className={styles.switch} aria-label="Tipo de partido" role="group">
          <button type="button" aria-pressed={mode === 'upcoming'} onClick={() => setMode('upcoming')}>Próximos</button>
          <button type="button" aria-pressed={mode === 'results'} onClick={() => setMode('results')}>Resultados</button>
        </div>}
      <button type="button" className={styles.toggle} aria-expanded={showCalendar} aria-label="Buscar por fecha" title="Buscar por fecha" onClick={() => setShowCalendar(open => !open)}>
        <CalendarDays size={19} aria-hidden />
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
      <div className={`filters ${styles.selects}`}>
        <label>Equipo<select value={team || (category ? `cat:${category}` : '')} onChange={event => pickTeam(event.target.value)}>
          <option value="">Todos</option>
          {/* Por categorías: primero «toda la categoría» y luego sus equipos */}
          {categories.map(cat => {
            const own = teams.filter(item => item.categoryId === cat.id);
            return own.length ? <optgroup key={cat.id} label={cat.name}>
              <option value={`cat:${cat.id}`}>Todos · {cat.name}</option>
              {own.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </optgroup> : null;
          })}
        </select></label>
        <label>Campo<select value={where} onChange={event => setWhere(event.target.value)}><option value="">Casa y fuera</option><option value="home">En casa</option><option value="away">Fuera</option></select></label>
      </div>
      {from && !visible.length
        ? <p className="empty">No hay partidos ese día. Prueba con otra fecha en el calendario.</p>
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
