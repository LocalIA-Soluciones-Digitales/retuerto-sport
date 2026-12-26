import Link from 'next/link';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { ClubInfo } from '../../components/club-info';
import { Families } from '../../components/families';
import { TeamCards } from '../../components/team-cards';
import { teamRows } from '../../lib/team-rows';
import { AnnouncementGrid, FormBadges, Heading, StatTiles } from '../../components/content';
import { Fixtures, LeagueFilter } from '../../components/filters';
import { Compare } from '../../components/compare';
import { CompareFromUrl, FixturesFromUrl } from '../../components/url-state';
import { InstallGuide } from '../../components/install';
import { Leaderboards, PlayerDirectory } from '../../components/leaders';
import { SettingsPanel } from '../../components/preferences';
import { clubPlayers, playerRows } from '../../lib/players';
import { crest, heroPhoto } from '../../lib/branding';
import { getClubData } from '../../lib/club';
import type { ClubData } from '../../lib/models';
import { average, percent, teamStats } from '../../lib/stats';
import { FactCards, Podiums, ResultBar, ResultsHeatmap } from '../../components/visual';
import { funFacts, podiums, teamSummaries, timeline } from '../../lib/insights';

export const revalidate = 3600;

const pages = {
  anuncios: ['Anuncios', 'Comunicados y avisos del club.'],
  partidos: ['Partidos', 'Agenda y resultados de todos los equipos del club.'],
  equipos: ['Equipos', 'Todos los equipos del club por categoría: puntos, forma, último resultado y próximo partido.'],
  clasificaciones: ['Clasificaciones', 'La tabla de cada competición en la que juega el club.'],
  estadisticas: ['Estadísticas', 'Rendimiento de los equipos y de los jugadores del club esta temporada.'],
  jugadores: ['Jugadores', 'Todos los jugadores del club con su ficha y sus números de la temporada.'],
  comparar: ['Comparar jugadores', 'Elige hasta tres jugadores y compara sus estadísticas cara a cara.'],
  familias: ['Familias', 'Cuándo y dónde juega cada equipo, cómo tener sus partidos en el móvil y con quién hablar en el club.'],
  club: ['El club', 'Sociedad Deportiva Retuerto Sport · Barakaldo, Bizkaia'],
  ajustes: ['Ajustes', 'Personaliza la web en este dispositivo.'],
} as const;

type Props = { params: Promise<{ section: string }> };
function getPage(section: string) {
  if (!Object.hasOwn(pages, section)) notFound();
  return pages[section as keyof typeof pages];
}
export function generateStaticParams() {
  return Object.keys(pages).map(section => ({ section }));
}
export async function generateMetadata({ params }: Props) {
  const { section } = await params;
  const [title, description] = getPage(section);
  // Listado de jugadores y comparador: fuera de los buscadores.
  const robots = section === 'jugadores' || section === 'comparar' ? { index: false, follow: false } : undefined;
  return { title, description, ...(robots ? { robots } : {}) };
}

function Statistics({ data }: { data: ClubData }) {
  const all = teamStats(data.matches);
  const perTeam = data.teams.map(team => {
    const stats = teamStats(data.matches.filter(match => match.teamId === team.id));
    const row = data.tables.find(table => table.competitionId === team.competitionId)?.rows.find(item => item.teamId === team.id);
    return { team, stats, row };
  });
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
      <Heading title="Los mejores del club" />
      <Podiums items={podiums(teamSummaries(data))} />
    </section>
    <section className="block">
      <Heading title="Todos los resultados de la temporada" />
      <ResultsHeatmap rows={data.teams.map(team => ({ team, points: timeline(data.matches.filter(match => match.teamId === team.id)) }))} />
    </section>
    <section className="block">
      <Heading title="¿Sabías que…?" />
      <FactCards facts={funFacts(data)} />
    </section>
    <section className="block">
      <Heading title="Rendimiento por equipo" />
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Rendimiento por equipo"><table>
        <caption>Temporada {data.seasons[0]?.name}</caption>
        <thead><tr><th scope="col">Equipo</th><th scope="col" title="Posición en la clasificación">Pos.</th><th scope="col" title="Partidos jugados">PJ</th><th scope="col" title="Ganados">PG</th><th scope="col" title="Empatados">PE</th><th scope="col" title="Perdidos">PP</th><th scope="col" title="Goles a favor">GF</th><th scope="col" title="Goles en contra">GC</th><th scope="col" title="Porcentaje de victorias">% V</th><th scope="col">Reparto</th><th scope="col">Racha</th></tr></thead>
        <tbody>{perTeam.map(({ team, stats, row }) => <tr key={team.id}>
          <th scope="row"><Link href={`/equipos/${team.id}`}>{team.name}</Link></th>
          <td>{row ? `${row.position}º` : '–'}</td><td>{stats.played}</td><td>{stats.won}</td><td>{stats.drawn}</td><td>{stats.lost}</td><td>{stats.goalsFor}</td><td>{stats.goalsAgainst}</td><td>{percent(stats.won, stats.played)}</td>
          <td className="bar-cell"><ResultBar won={stats.won} drawn={stats.drawn} lost={stats.lost} /></td>
          <td><FormBadges form={stats.form} /></td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <section className="block">
      <Heading title="Rankings de jugadores" href="/comparar" action="Comparar jugadores" />
      {statsTeams.length
        ? <Leaderboards players={playerRows(clubPlayers(data))} categories={data.categories} />
        : <p className="empty">Las estadísticas individuales no están activadas para ningún equipo.</p>}
      <p className="note">Estadísticas individuales calculadas a partir de las actas oficiales de la federación; los minutos son aproximados.</p>
    </section>
  </>;
}

export default async function Section({ params }: Props) {
  const { section } = await params;
  const [title, description] = getPage(section);
  const data = await getClubData();
  const rows = section === 'jugadores' || section === 'comparar' ? playerRows(clubPlayers(data)) : [];
  return <>
    {section !== 'club' && <div className="page-intro"><div><h1>{title}</h1><p>{description}</p></div></div>}
    {section === 'equipos' && (data.teams.length ? <TeamCards rows={teamRows(data)} categories={data.categories} /> : <p className="empty">No hay equipos disponibles.</p>)}
    {section === 'partidos' && <Suspense fallback={<Fixtures matches={data.matches} teams={data.teams} categories={data.categories} initialResults={false} />}>
      <FixturesFromUrl matches={data.matches} teams={data.teams} categories={data.categories} />
    </Suspense>}
    {section === 'clasificaciones' && <LeagueFilter competitions={data.competitions} tables={data.tables} teams={data.teams} seasons={data.seasons} />}
    {section === 'estadisticas' && <Statistics data={data} />}
    {section === 'familias' && <Families rows={teamRows(data)} categories={data.categories} />}
    {section === 'anuncios' && (data.announcements.length ? <AnnouncementGrid announcements={data.announcements} /> : <p className="empty">Todavía no hay anuncios publicados.</p>)}
    {section === 'ajustes' && <><InstallGuide /><div className="block"><SettingsPanel teams={data.teams} /></div></>}
    {section === 'jugadores' && <PlayerDirectory players={rows} categories={data.categories} teams={data.teams.map(team => ({ id: team.id, name: team.name, categoryId: team.categoryId }))} />}
    {section === 'comparar' && <Suspense fallback={<Compare players={rows} teams={data.teams.filter(team => rows.some(row => row.teamId === team.id)).map(team => ({ id: team.id, name: team.name }))} initial={[]} />}><CompareFromUrl players={rows} teams={data.teams.filter(team => rows.some(row => row.teamId === team.id)).map(team => ({ id: team.id, name: team.name }))} /></Suspense>}
    {section === 'club' && <ClubInfo crest={crest?.src ?? null} photo={heroPhoto?.src ?? '/campo.webp'} teamCount={data.teams.length}
      categories={data.categories.filter(category => data.teams.some(team => team.categoryId === category.id)).map(category => category.name)} />}
  </>;
}
