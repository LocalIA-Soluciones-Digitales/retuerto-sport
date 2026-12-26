import { clubName } from '../../../lib/branding';
import { getClubData } from '../../../lib/club';
import { categories } from '../../../lib/fvf/teams';

/**
 * Calendario de un equipo en formato iCalendar (.ics): se abre en el móvil
 * y añade todos los partidos pendientes a la agenda de las familias.
 */
export const dynamic = 'force-static';
export const revalidate = 3600;

export async function generateStaticParams() {
  const { teams } = await getClubData();
  return teams.map(team => ({ team: `${team.id}.ics` }));
}

const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/([,;])/g, '\\$1');
const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const day = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date(iso)).replace(/-/g, '');

/** Pliega las líneas a 75 octetos, como pide la norma. */
function fold(line: string) {
  const out: string[] = [];
  let rest = line;
  while (Buffer.byteLength(rest) > 75) {
    let cut = 75;
    while (Buffer.byteLength(rest.slice(0, cut)) > 75) cut--;
    out.push(rest.slice(0, cut));
    rest = ' ' + rest.slice(cut);
  }
  out.push(rest);
  return out.join('\r\n');
}

export async function GET(_request: Request, { params }: { params: Promise<{ team: string }> }) {
  const { team: file } = await params;
  const data = await getClubData();
  const team = data.teams.find(item => `${item.id}.ics` === file);
  if (!team) return new Response('Equipo no encontrado', { status: 404 });

  const minutes = (categories.find(item => item.id === team.categoryId)?.matchMinutes ?? 90) + 20;
  const now = stamp(new Date(data.sync.updatedAt));
  const events = data.matches
    .filter(match => match.teamId === team.id && match.status !== 'finished' && match.date)
    .flatMap(match => {
      const start = new Date(match.date!);
      const when = match.timeTbd
        ? [`DTSTART;VALUE=DATE:${day(match.date!)}`]
        : [`DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + minutes * 60_000))}`];
      return [
        'BEGIN:VEVENT',
        `UID:${match.id}@retuerto-sport`,
        `DTSTAMP:${now}`,
        ...when,
        `SUMMARY:${escape(`${team.name}: ${match.home} - ${match.away}`)}`,
        `LOCATION:${escape(match.venue)}`,
        `DESCRIPTION:${escape(`Jornada ${match.round}${match.timeTbd ? ' · hora por confirmar' : ''}. Datos de la Federación Vizcaína de Fútbol.`)}`,
        'END:VEVENT',
      ];
    });

  const body = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Retuerto Sport//Calendario//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escape(`${team.name} · ${clubName}`)}`, 'X-WR-TIMEZONE:Europe/Madrid',
    ...events, 'END:VCALENDAR',
  ].map(fold).join('\r\n') + '\r\n';

  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${team.id}.ics"`,
    },
  });
}
