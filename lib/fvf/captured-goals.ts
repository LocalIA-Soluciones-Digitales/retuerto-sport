import type { SheetGoal, SheetPlayer } from './parsers';
import type { ClubSheet } from './players';
import { key } from './text';

export interface CapturedGoal {
  name: string;
  minute: number | null;
  home: number;
  away: number;
}
export interface Score { home: number; away: number }

/** El marcador acumulado identifica al equipo beneficiado; la plantilla identifica al autor.
 * Solo inferimos el tipo si cada incremento es de un gol y el autor pertenece inequívocamente
 * a uno de los dos equipos. La captura de texto no conserva el icono del penalti. */
export function classifyCapturedGoals(rows: CapturedGoal[], home: SheetPlayer[], away: SheetPlayer[]) {
  const local = new Set(home.map(p => key(p.name)));
  const visitor = new Set(away.map(p => key(p.name)));
  let previous: Score = { home: 0, away: 0 };
  const goals: SheetGoal[] = [];
  let consistent = true;
  for (const row of rows) {
    const dh = row.home - previous.home;
    const da = row.away - previous.away;
    previous = { home: row.home, away: row.away };
    const h = local.has(key(row.name));
    const a = visitor.has(key(row.name));
    if (!(dh === 1 && da === 0 || dh === 0 && da === 1) || h === a) {
      consistent = false;
      continue;
    }
    goals.push({ name: row.name, minute: row.minute, type: h === (dh === 1) ? 'normal' : 'own' });
  }
  return { goals, consistent, score: previous };
}

/** Corrige solo los goles normales cuya autoría y minuto coinciden con una captura
 * íntegra y cuyo marcador demuestra que fueron en propia. No sustituye plantillas,
 * tarjetas, cambios ni tipos explícitos del HTML (por ejemplo, penaltis). */
export function repairCapturedOwnGoals(existing: ClubSheet, verified: ClubSheet): ClubSheet | null {
  if (!existing.rival || !verified.rival || existing.actaId !== verified.actaId || existing.teamCode !== verified.teamCode) return null;
  function repair<T extends { minute: number | null; type: SheetGoal['type'] }>(
    old: T[], fresh: T[], identity: (g: T) => string | undefined,
  ): T[] | null {
    if (old.length !== fresh.length) return null;
    const seen = new Set<number>();
    const repaired: T[] = [];
    for (const g of old) {
      const who = identity(g);
      if (who === undefined || g.minute === null) return null;
      const candidates = fresh.map((f, index) => ({ f, index })).filter(({ f, index }) => !seen.has(index) && identity(f) === who && f.minute === g.minute);
      // Dos goles del mismo autor y minuto no permiten asignar el tipo inequívocamente.
      if (candidates.length !== 1) return null;
      const { f, index } = candidates[0];
      seen.add(index);
      if (f.type !== 'own' && g.type === 'own' || f.type === 'own' && g.type === 'penalty') return null;
      repaired.push(f.type === 'own' && g.type === 'normal' ? { ...g, type: 'own' } : g);
    }
    return repaired;
  }
  const goals = repair(existing.goals, verified.goals, g => key(g.name));
  const rivalGoals = repair(existing.rival.goals, verified.rival.goals, g => g.number === undefined ? undefined : String(g.number));
  if (!goals || !rivalGoals) return null;
  return { ...existing, goals, rival: { ...existing.rival, goals: rivalGoals } };
}
