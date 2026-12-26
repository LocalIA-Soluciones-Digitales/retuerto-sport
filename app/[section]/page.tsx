import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClubInfo } from '../../components/club-info';
import { AnnouncementGrid, FormBadges, Heading, PlayerTable, StatTiles, TeamCard } from '../../components/content';
import { ClubMark } from '../../components/club-mark';
import { Fixtures, LeagueFilter } from '../../components/filters';
import { SettingsPanel } from '../../components/preferences';
import { crest } from '../../lib/branding';
import { getClubData } from '../../lib/club';
import type { ClubData } from '../../lib/models';
import { average, percent, teamStats } from '../../lib/stats';

export const revalidate = 3600;

const pages = {
  anuncios: ['Anuncios', 'Comunicados y avisos del club.'],
  partidos: ['Partidos', 'Agenda y resultados de todos los equipos del club.'],
  equipos: ['Equipos', 'Toda la cantera del Retuerto Sport, por categorías.'],
  clasificaciones: ['Clasificaciones', 'La tabla de cada competición en la que juega el club.'],
  estadisticas: ['Estadísticas', 'Rendimiento de los equipos y de los jugadores del club esta temporada.'],
  club: ['El club', 'Sociedad Deportiva Retuerto Sport · Barakaldo, Bizkaia'],
  ajustes: ['Ajustes', 'Personaliza la web en este dispositivo.'],
} as const;

type Props = { params: Promise<{ section: string }>; searchParams: Promise<{ estado?: string | string[]; equipo?: string | string[] }> };
function getPage(section: string) {
  if (!Object.hasOwn(pages, section)) notFound();
  return pages[section as keyof typeof pages];
}
export function generateStaticParams() {
  return Object.keys(pages).map(section => ({ section }));
}
export async function generateMetadata({ params }: Props) {
  const [title, description] = getPage((await params).section);
  return { title, description };
}

function Statistics({ data }: { data: ClubData }) {
  const all = teamStats(data.matches);
  const perTeam = data.teams.map(team => {
    const stats = teamStats(data.matches.filter(match => match.teamId === team.id));
    const row = data.tables.find(table => table.competitionId === team.competitionId)?.rows.find(item => item.teamId === team.id);
    return { team, stats, row };
  });
  const players = data.players;
  const scorers = [...players].filter(player => player.goals > 0).sort((a, b) => b.goals - a.goals || a.minutes - b.minutes).slice(0, 15);
  const statsTeams = data.teams.filter(team => team.playerStats);
  return <>
    <section className="block">
      <Heading title="El club en cifras" />
      <StatTiles items={[
        ['Partidos jugados', all.played, `${data.teams.length} equipos`],
        ['Victorias', all.won, percent(all.won, all.played)],
        ['Empates', all.drawn, percent(all.drawn, all.played)],
        ['Derrotas', all.lost, percent(all.lost, all.played)],
        ['Goles a favor', all.goalsFor, `${average(all.goalsFor, all.played)} por partido`],
        ['Goles en contra', all.goalsAgainst, `${average(all.goalsAgainst, all.played)} por partido`],
        ['Porterías a cero', all.cleanSheets, percent(all.cleanSheets, all.played)],
      ]} />
    </section>
    <section className="block">
      <Heading title="Rendimiento por equipo" />
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Rendimiento por equipo"><table>
        <caption>Temporada {data.seasons[0]?.name}</caption>
        <thead><tr><th scope="col">Equipo</th><th scope="col" title="Posición en la clasificación">Pos.</th><th scope="col" title="Partidos jugados">PJ</th><th scope="col" title="Ganados">PG</th><th scope="col" title="Empatados">PE</th><th scope="col" title="Perdidos">PP</th><th scope="col" title="Goles a favor">GF</th><th scope="col" title="Goles en contra">GC</th><th scope="col" title="Porcentaje de victorias">% V</th><th scope="col">Racha</th></tr></thead>
        <tbody>{perTeam.map(({ team, stats, row }) => <tr key={team.id}>
          <th scope="row"><Link href={`/equipos/${team.id}`}>{team.name}</Link></th>
          <td>{row ? `${row.position}º` : '–'}</td><td>{stats.played}</td><td>{stats.won}</td><td>{stats.drawn}</td><td>{stats.lost}</td><td>{stats.goalsFor}</td><td>{stats.goalsAgainst}</td><td>{percent(stats.won, stats.played)}</td>
          <td><FormBadges form={stats.form} /></td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <section className="block">
      <Heading title="Goleadores del club" />
      {statsTeams.length
        ? <PlayerTable players={scorers} teams={data.teams} caption={`Goleadores · ${statsTeams.map(team => team.name).join(', ')}`} />
        : <p className="empty">Las estadísticas individuales no están activadas para ningún equipo.</p>}
      <p className="note">Estadísticas individuales calculadas a partir de las actas oficiales. Por privacidad, solo se publican las de {statsTeams.length ? statsTeams.map(team => team.name).join(', ') : 'los equipos que el club autorice'}; los minutos son aproximados.</p>
    </section>
  </>;
}

export default async function Section({ params, searchParams }: Props) {
  const { section } = await params;
  const [title, description] = getPage(section);
  const data = await getClubData();
  const query = await searchParams;
  const initialResults = section === 'partidos' && query.estado === 'resultados';
  const initialTeam = section === 'partidos' && typeof query.equipo === 'string' ? query.equipo : '';
  return <>
    <div className={section === 'club' ? 'page-intro club-intro' : 'page-intro'}>
      {section === 'club' && <ClubMark crest={crest?.src ?? null} size={52} />}
      <div><h1>{title}</h1><p>{description}</p></div>
    </div>
    {section === 'equipos' && (data.categories.length ? data.categories.map(category => {
      const teams = data.teams.filter(team => team.categoryId === category.id);
      if (!teams.length) return null;
      return <section className="block" key={category.id}><Heading title={category.name} />
        <div className="team-grid">{teams.map(team => {
          const competition = data.competitions.find(item => item.id === team.competitionId);
          return <TeamCard key={team.id} team={team} subtitle={competition ? [competition.name, competition.groupName].filter(Boolean).join(' · ') : undefined} />;
        })}</div>
      </section>;
    }) : <p className="empty">No hay equipos disponibles.</p>)}
    {section === 'partidos' && <Fixtures key={`${initialResults}-${initialTeam}`} matches={data.matches} teams={data.teams} categories={data.categories} initialResults={initialResults} initialTeam={initialTeam} />}
    {section === 'clasificaciones' && <LeagueFilter competitions={data.competitions} tables={data.tables} teams={data.teams} seasons={data.seasons} />}
    {section === 'estadisticas' && <Statistics data={data} />}
    {section === 'anuncios' && <AnnouncementGrid announcements={data.announcements} />}
    {section === 'ajustes' && <SettingsPanel teams={data.teams} />}
    {section === 'club' && <ClubInfo />}
  </>;
}
