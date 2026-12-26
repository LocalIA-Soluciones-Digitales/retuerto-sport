'use client';

import { useState } from 'react';
import { MatchList, Standings } from './content';
import type { Category, Competition, Match, Season, Table, Team } from '../lib/models';

export function Fixtures({ matches, teams, categories, initialResults, initialTeam = '' }: { matches: Match[]; teams: Team[]; categories: Category[]; initialResults: boolean; initialTeam?: string }) {
  const [mode, setMode] = useState(initialResults ? 'results' : 'upcoming');
  const [category, setCategory] = useState(() => teams.find(team => team.id === initialTeam)?.categoryId ?? '');
  const [team, setTeam] = useState(initialTeam);
  const [where, setWhere] = useState('');
  const eligible = teams.filter(item => !category || item.categoryId === category);
  const visible = matches.filter(match => (mode === 'results' ? match.status === 'finished' : match.status !== 'finished')
    && eligible.some(item => item.id === match.teamId) && (!team || team === match.teamId) && (!where || match.clubSide === where))
    .sort((a, b) => mode === 'results' ? (b.date ?? '').localeCompare(a.date ?? '') : (a.date ?? '\uffff').localeCompare(b.date ?? '\uffff'))
    .slice(0, team ? undefined : 150);
  return <>
    <div className="segmented" aria-label="Tipo de partido" role="group">
      <button aria-pressed={mode === 'upcoming'} onClick={() => setMode('upcoming')}>Próximos</button>
      <button aria-pressed={mode === 'results'} onClick={() => setMode('results')}>Resultados</button>
    </div>
    <div className="filters">
      <label>Categoría<select value={category} onChange={event => { setCategory(event.target.value); setTeam(''); }}><option value="">Todas</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Equipo<select value={team} onChange={event => setTeam(event.target.value)}><option value="">Todos</option>{eligible.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label>Campo<select value={where} onChange={event => setWhere(event.target.value)}><option value="">Casa y fuera</option><option value="home">En casa</option><option value="away">Fuera</option></select></label>
    </div>
    <MatchList matches={visible} teams={teams} />
  </>;
}

export function LeagueFilter({ competitions, tables, teams, seasons }: { competitions: Competition[]; tables: Table[]; teams: Team[]; seasons: Season[] }) {
  const withTable = teams.filter(team => tables.some(table => table.competitionId === team.competitionId && table.rows.length));
  const [teamId, setTeamId] = useState(withTable[0]?.id ?? '');
  const team = withTable.find(item => item.id === teamId);
  const competition = competitions.find(item => item.id === team?.competitionId);
  const caption = competition ? [competition.name, competition.groupName, seasons.find(season => season.id === competition.seasonId)?.name].filter(Boolean).join(' · ') : 'Clasificación';
  if (!withTable.length) return <p className="empty">Todavía no hay clasificaciones sincronizadas.</p>;
  return <>
    <div className="filters single">
      <label>Equipo<select value={teamId} onChange={event => setTeamId(event.target.value)}>{withTable.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    </div>
    <Standings caption={caption} rows={tables.find(table => table.competitionId === team?.competitionId)?.rows ?? []} />
  </>;
}
