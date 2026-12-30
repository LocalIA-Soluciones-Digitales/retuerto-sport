'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useNavigationQuery } from './navigation-query';
import { playerMatchBack, roundUrl, squadUrl } from '../lib/navigation-links';

export function PlayerBack({ teams, matchIds }: { teams: { id: string; name: string }[]; matchIds: string[] }) {
  const from = useNavigationQuery('partido');
  const fromTeam = useNavigationQuery('equipo');
  const match = playerMatchBack(from, matchIds);
  const team = teams.find(t => t.id === fromTeam) ?? teams[0];
  return <div className="detail-back-links">
    {match && <Link className="back" href={match}><ArrowLeft size={17} aria-hidden /> Volver al partido</Link>}
    {team && <Link className="back" href={squadUrl(team.id)}>{!match && <ArrowLeft size={17} aria-hidden />} Volver a plantilla · {team.name}</Link>}
  </div>;
}

export function MatchBack({ teamId, teamName, round, hasRound }: { teamId: string; teamName: string; round: number; hasRound: boolean }) {
  const from = useNavigationQuery('desde');
  const useRound = hasRound && from === 'jornada';
  return <div className="detail-back-links">
    <Link className="back" href={useRound ? roundUrl(teamId, round) : `/equipos/${encodeURIComponent(teamId)}`}><ArrowLeft size={17} aria-hidden /> {useRound ? `Volver a jornada ${round}` : teamName}</Link>
    {hasRound && !useRound && <Link className="back" href={roundUrl(teamId, round)}>Ver jornada {round}</Link>}
    {useRound && <Link className="back" href={`/equipos/${encodeURIComponent(teamId)}`}>{teamName}</Link>}
  </div>;
}
