import { notFound } from 'next/navigation';
import { ClubPage } from '../../../components/club-page';
import { ContactPage } from '../../../components/contact-page';
import { TeamCards } from '../../../components/team-cards';
import { teamGroups } from '../../../lib/team-groups';
import { teamRows } from '../../../lib/team-rows';
import { TeamSwitcher } from '../../../components/team-switcher';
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
import { heroPhoto } from '../../../lib/branding';
import { getClubData } from '../../../lib/club';
import { getNoticias } from '../../../lib/noticias';
import { pageMetadata } from '../../../lib/site';
import { StatsDashboard } from '../../../components/stats-dashboard';
import { renderTime } from '../../../lib/schedule';
import { clubStats } from '../../../lib/club-stats';

export const revalidate = 600;

const pages = {
  anuncios: ['Noticias', 'Actualidad, comunicados y avisos del SD Retuerto Sport.'],
  partidos: ['Partidos', 'Agenda y resultados de todos los equipos del club.'],
  equipos: ['Equipos', 'Elige un equipo y lo tienes todo: próximo partido, cómo va, clasificación, resultados y plantilla.'],
  estadisticas: ['Estadísticas', 'Equipos y jugadores del club esta temporada: cifras, rankings, fichas y comparador.'],
  club: ['El club', 'Sociedad Deportiva Retuerto Sport · Barakaldo, Bizkaia'],
  contacto: ['Contacto', 'Teléfonos por categoría, correo, horario de atención y cómo llegar al campo de Ibarreta.'],
  ajustes: ['Avisos y app', 'Activa las notificaciones, instala la web en el móvil y marca tu equipo favorito.'],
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
    {section !== 'club' && section !== 'contacto' && section !== 'equipos' && section !== 'partidos' && section !== 'estadisticas' && <div className="page-intro"><div><h1>{title}</h1><p>{description}</p></div></div>}
    {section === 'equipos' && <TeamSwitcher groups={teamGroups(data)} />}
    {section === 'equipos' && (data.teams.length ? <TeamCards rows={teamRows(data)} categories={data.categories} /> : <p className="empty">No hay equipos disponibles.</p>)}
    {section === 'partidos' && <FixturesFromUrl renderedAt={renderTime()} photo={heroPhoto?.src ?? null} title={title} description={description} groups={teamGroups(data)} matches={data.matches} teams={data.teams} categories={data.categories} />}
    {section === 'estadisticas' && <StatsTabs title={title} facts={[
      { label: 'Temporada', value: data.seasons[0]?.name ?? '' },
      { label: 'Equipos', value: String(data.teams.length) },
      { label: 'Jugadores', value: rows.length.toLocaleString('es-ES') },
    ].filter(fact => fact.value && fact.value !== '0')} panels={{
      equipos: <StatsDashboard data={clubStats(data)} groups={teamGroups(data)} />,
      jugadores: <>
        <Leaderboards players={rows} groups={teamGroups(data)} />
        <div className="block"><Heading title="Todos los jugadores" />
          <PlayerDirectory players={rows} groups={teamGroups(data)} /></div>
      </>,
      comparar: <CompareFromUrl players={rows} teams={data.teams.filter(team => rows.some(row => row.teamId === team.id)).map(team => ({ id: team.id, name: team.name }))} />,
    }} />}
    {section === 'anuncios' && <><h2 className="sr-only">Todas las noticias</h2><NewsIndex items={await getNoticias()} /></>}
    {section === 'ajustes' && <><PanelAvisos equipos={await equiposParaAvisos()} /><div className="block"><InstallGuide /></div><div className="block"><SettingsPanel teams={data.teams} /></div></>}
    {section === 'club' && <ClubPage photo={heroPhoto?.src ?? '/campo.webp'} groups={teamGroups(data)} rows={teamRows(data)} />}
    {section === 'contacto' && <ContactPage photo={heroPhoto?.src ?? '/campo.webp'} groups={teamGroups(data)} />}
  </>;
}
