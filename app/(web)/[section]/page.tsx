import { notFound } from 'next/navigation';
import { ClubInfo } from '../../../components/club-info';
import { Families } from '../../../components/families';
import { TeamCards } from '../../../components/team-cards';
import { teamGroups } from '../../../lib/team-groups';
import { switcherGroups, teamRows } from '../../../lib/team-rows';
import { TeamSwitcher } from '../../../components/team-hub';
import hub from '../../../components/team-hub.module.css';
import { Heading } from '../../../components/content';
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
import { pageMetadata } from '../../../lib/site';
import { StatsDashboard } from '../../../components/stats-dashboard';
import { clubStats } from '../../../lib/club-stats';

export const revalidate = 3600;

const pages = {
  anuncios: ['Noticias', 'Actualidad, comunicados y avisos del SD Retuerto Sport.'],
  partidos: ['Partidos', 'Agenda y resultados de todos los equipos del club.'],
  equipos: ['Equipos', 'Elige un equipo y lo tienes todo: próximo partido, cómo va, clasificación, resultados y plantilla.'],
  estadisticas: ['Estadísticas', 'Equipos y jugadores del club esta temporada: cifras, rankings, fichas y comparador.'],
  club: ['El club', 'Sociedad Deportiva Retuerto Sport · Barakaldo, Bizkaia'],
  ajustes: ['Avisos y app', 'Activa las notificaciones, instala la web en el móvil, marca tu equipo y elige cómo verla en este dispositivo.'],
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

export default async function Section({ params }: Props) {
  const { section } = await params;
  const [title, description] = getPage(section);
  const data = await getClubData();
  const rows = section === 'estadisticas' ? playerRows(clubPlayers(data)) : [];
  return <>
    {section === 'equipos' && <header className={hub.intro}><div className={hub.introText}><h1>{title}</h1><p>{description}</p></div></header>}
    {section !== 'club' && section !== 'equipos' && section !== 'partidos' && <div className="page-intro"><div><h1>{title}</h1><p>{description}</p></div></div>}
    {section === 'equipos' && <TeamSwitcher groups={switcherGroups(data)} />}
    {section === 'equipos' && (data.teams.length ? <TeamCards rows={teamRows(data)} categories={data.categories} /> : <p className="empty">No hay equipos disponibles.</p>)}
    {section === 'partidos' && <FixturesFromUrl photo={heroPhoto?.src ?? null} title={title} description={description} groups={teamGroups(data)} matches={data.matches} teams={data.teams} categories={data.categories} />}
    {section === 'estadisticas' && <StatsTabs panels={{
      equipos: <StatsDashboard data={clubStats(data)} />,
      jugadores: <>
        <Heading title="Rankings" />
        <Leaderboards players={rows} categories={data.categories} />
        <p className="note">Calculado con las actas oficiales de la federación. Los minutos son aproximados.</p>
        <div className="block"><Heading title="Todos los jugadores" />
          <PlayerDirectory players={rows} categories={data.categories} teams={data.teams.map(team => ({ id: team.id, name: team.name, categoryId: team.categoryId }))} /></div>
      </>,
      comparar: <CompareFromUrl players={rows} teams={data.teams.filter(team => rows.some(row => row.teamId === team.id)).map(team => ({ id: team.id, name: team.name }))} />,
    }} />}
    {section === 'anuncios' && (data.announcements.length ? <><h2 className="sr-only">Todos los anuncios</h2><NewsIndex items={data.announcements} /></> : <p className="empty">Todavía no hay anuncios publicados.</p>)}
    {section === 'ajustes' && <><PanelAvisos equipos={await equiposParaAvisos()} /><div className="block"><InstallGuide /></div><div className="block"><SettingsPanel teams={data.teams} /></div></>}
    {section === 'club' && <ClubInfo crest={crest?.src ?? null} photo={heroPhoto?.src ?? '/campo.webp'} teamCount={data.teams.length}
      categories={data.categories.filter(category => data.teams.some(team => team.categoryId === category.id)).map(category => category.name)}
      familias={<Families rows={teamRows(data)} categories={data.categories} />} />}
  </>;
}
