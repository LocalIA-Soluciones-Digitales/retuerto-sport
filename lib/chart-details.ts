import type { TimelinePoint } from './insights';
import type { PlayerAppearance } from './models';

export type PlayerMetric = 'played' | 'minutes' | 'goals' | 'starts' | 'called' | 'yellow' | 'red';
export function appearanceValue(a: PlayerAppearance, metric: PlayerMetric): number {
  switch(metric) {
    case 'played': return Number(a.started || a.minutes > 0);
    case 'called': return 1;
    case 'starts': return Number(a.started);
    default: return a[metric];
  }
}

export function goalEvolution(line: TimelinePoint[]) {
  const rounds = [...new Set(line.map(p => p.match.round))].sort((a,b) => a-b);
  let own = 0, rival = 0;
  return rounds.map(round => {
    const matches = line.filter(p => p.match.round === round);
    own += matches.reduce((n,p) => n+p.own,0);
    rival += matches.reduce((n,p) => n+p.rival,0);
    return {round, own, rival, matches};
  });
}
