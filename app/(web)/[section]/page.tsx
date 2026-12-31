import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ClubInfo } from '../../../components/club-info';
import { Families } from '../../../components/families';
import { TeamCards } from '../../../components/team-cards';
import { switcherGroups, teamRows } from '../../../lib/team-rows';
import { TeamSwitcher } from '../../../components/team-hub';
import hub from '../../../components/team-hub.module.css';
import { FormBadges, Heading } from '../../../components/content';
import { NewsIndex } from '../../../components/news';
import { CompareFromUrl, FixturesFromUrl } from '../../../components/url-state';
import { PanelAvisos } from '../../../components/avisos';
import { equiposParaAvisos } from '../../../lib/avisos/equipos';
import { InstallGuide } from '../../../components/install';
import { Leaderboards, PlayerDirectory } from '../../../components/leaders';
import { SettingsPanel } from '../../../components/preferences';
import { StatsTabs } from '../../../components/stats-tabs';
import { clubPlayers, playerRows } from '../../../lib/players';
import { crest, heroPhoto } from '../../../lib/branding';
import { getClubData } from '../../../lib/club';
import type { ClubData } from '../../../lib/models';
import { pageMetadata } from '../../../lib/site';
import { percent, teamStats } from '../../../lib/stats';
import { ClubOverview } from '../../../components/club-overview';
import { FactCards, Podiums, ResultBar, ResultsHeatmap } from '../../../components/visual';
import { funFacts, podiums, teamSummaries, timeline } from '../../../lib/insights';

export const revalidate = 3600;

const pages = {
  anuncios: ['Noticias', 'Actualidad, comunicados y avisos del SD Retuerto Sport.'],
  partidos: ['Partidos', 'Agenda y resultados de todos los equipos del club.'],
  equipos: ['Equipos', 'Elige un equipo y lo tienes todo: próximo partido, cómo va, clasificación, resultados y plantilla.'],
  estadisticas: ['Estadísticas', 'Equipos y jugadores del club esta temporada: cifras, rankings, fichas y comparador.'],
  club: ['El club', 'Sociedad Deportiva Retuerto Sport · Barakaldo, Bizkaia'],
  ajustes: ['La app del club', 'Instala la web en el móvil, activa los avisos, marca tu equipo y elige cómo verla en este dispositivo.'],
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
  // Estadísticas lleva ahora el listado de jugadores (menores): fuera de los buscadores, como antes /jugadores.
  // La app (antes Ajustes) depende del dispositivo.
  const robots = section === 'estadisticas' ? { index: false, follow: false }
    : section === 'ajustes' ? { index: false, follow: true } : undefined;
  return { ...pageMetadata({ title, description, path: `/${section}` }), ...(robots ? { robots } : {}) };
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
      <ClubOverview stats={all} teams={data.teams.length} />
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
      <Heading title="Rankings de jugadores" />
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
  const rows = section === 'estadisticas' ? playerRows(clubPlayers(data)) : [];
  return <>
    {section === 'equipos' && <header className={hub.intro}><div className={hub.introText}><h1>{title}</h1><p>{description}</p></div></header>}
    {section !== 'club' && section !== 'equipos' && <div className="page-intro"><div><h1>{title}</h1><p>{description}</p></div></div>}
    {section === 'equipos' && <TeamSwitcher groups={switcherGroups(data)} />}
    {section === 'equipos' && (data.teams.length ? <TeamCards rows={teamRows(data)} categories={data.categories} /> : <p className="empty">No hay equipos disponibles.</p>)}
    {section === 'partidos' && <FixturesFromUrl matches={data.matches} teams={data.teams} categories={data.categories} />}
    {section === 'estadisticas' && <StatsTabs panels={{
      equipos: <Statistics data={data} />,
      jugadores: <PlayerDirectory players={rows} categories={data.categories} teams={data.teams.map(team => ({ id: team.id, name: team.name, categoryId: team.categoryId }))} />,
      comparar: <CompareFromUrl players={rows} teams={data.teams.filter(team => rows.some(row => row.teamId === team.id)).map(team => ({ id: team.id, name: team.name }))} />,
    }} />}
    {section === 'anuncios' && (data.announcements.length ? <><h2 className="sr-only">Todos los anuncios</h2><NewsIndex items={data.announcements} /></> : <p className="empty">Todavía no hay anuncios publicados.</p>)}
    {section === 'ajustes' && <><PanelAvisos equipos={await equiposParaAvisos()} /><div className="block"><InstallGuide /></div><div className="block"><SettingsPanel teams={data.teams} /></div></>}
    {section === 'club' && <ClubInfo crest={crest?.src ?? null} photo={heroPhoto?.src ?? '/campo.webp'} teamCount={data.teams.length}
      categories={data.categories.filter(category => data.teams.some(team => team.categoryId === category.id)).map(category => category.name)}
      familias={<Families rows={teamRows(data)} categories={data.categories} />} />}
  </>;
}
