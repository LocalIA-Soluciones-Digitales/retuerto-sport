import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { FormBadges, Heading, MatchCard, MatchGrid, MatchList, PlayerTable, ScorersTable, Standings, StatTiles } from '../../../components/content';
import { Favorite } from '../../../components/preferences';
import { getClubData } from '../../../lib/club';
import { dateLabel } from '../../../lib/dates';
import { average, formLabel, goalsOf, teamStats } from '../../../lib/stats';

export const revalidate = 3600;

type Props = { params: Promise<{ section: string; slug: string }> };
async function load(params: Props['params']) {
  const { section, slug } = await params;
  const data = await getClubData();
  if (section === 'equipos') {
    const team = data.teams.find(item => item.id === slug);
    if (team) return { kind: 'team' as const, data, team };
  }
  if (section === 'anuncios') {
    const announcement = data.announcements.find(item => item.slug === slug);
    if (announcement) return { kind: 'announcement' as const, announcement };
  }
  notFound();
}
export async function generateMetadata({ params }: Props) {
  const item = await load(params);
  return item.kind === 'team'
    ? { title: item.team.name, description: `Partidos, clasificación y estadísticas de ${item.team.name} del Retuerto Sport.` }
    : { title: item.announcement.title, description: item.announcement.excerpt };
}
export async function generateStaticParams() {
  const { teams, announcements } = await getClubData();
  return [...teams.map(item => ({ section: 'equipos', slug: item.id })), ...announcements.map(item => ({ section: 'anuncios', slug: item.slug }))];
}

export default async function Detail({ params }: Props) {
  const item = await load(params);
  if (item.kind === 'announcement') {
    const { announcement } = item;
    return <><Link className="back" href="/anuncios"><ArrowLeft size={17} /> Anuncios</Link>
      <article className="article panel">
        <div className="news-meta">{announcement.category} · {dateLabel(announcement.date, { dateStyle: 'long' })}</div>
        <h1>{announcement.title}</h1>
        {announcement.excerpt && <p className="excerpt">{announcement.excerpt}</p>}
        <div className="prose" dangerouslySetInnerHTML={{ __html: announcement.html }} />
      </article></>;
  }

  const { data, team } = item;
  const competition = data.competitions.find(row => row.id === team.competitionId);
  const matches = data.matches.filter(match => match.teamId === team.id);
  const finished = matches.filter(match => match.status === 'finished').sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));
  const pending = matches.filter(match => match.status !== 'finished').sort((a, b) => (a.date ?? '\uffff').localeCompare(b.date ?? '\uffff'));
  const stats = teamStats(matches);
  const table = data.tables.find(row => row.competitionId === team.competitionId);
  const row = table?.rows.find(entry => entry.teamId === team.id);
  const players = data.players.filter(player => player.teamId === team.id);
  const scorers = data.scorers.filter(scorer => scorer.competitionId === team.competitionId);
  const groupTop = scorers.slice(0, 10);
  const caption = [competition?.name, competition?.groupName].filter(Boolean).join(' · ');
  const fvfLink = team.fvf && competition?.fvf
    ? `https://www.fvf-bff.eus/pnfg/NPcd/NFG_VisCompeticiones_Grupo?cod_primaria=1000123&codequipo=${team.fvf.teamCode}&codgrupo=${competition.fvf.groupCode}`
    : null;
  const best = stats.biggestWin ? goalsOf(stats.biggestWin) : null;

  return <><Link className="back" href="/equipos"><ArrowLeft size={17} /> Equipos</Link>
    <div className="page-intro detail-intro"><div><h1>{team.name}</h1><p>{caption || 'Competición por confirmar'}</p></div><Favorite team={team} /></div>

    <section className="block">
      <StatTiles items={[
        ['Clasificación', row ? `${row.position}º` : '–', row ? `${row.points} puntos` : 'Sin clasificación'],
        ['Partidos', stats.played, `${stats.won} V · ${stats.drawn} E · ${stats.lost} D`],
        ['Goles', `${stats.goalsFor}–${stats.goalsAgainst}`, `${average(stats.goalsFor, stats.played)} a favor por partido`],
        ['En casa', `${stats.home.won}-${stats.home.drawn}-${stats.home.lost}`, 'V-E-D'],
        ['Fuera', `${stats.away.won}-${stats.away.drawn}-${stats.away.lost}`, 'V-E-D'],
        ['Porterías a cero', stats.cleanSheets],
        ...(stats.streak ? [['Racha', `${stats.streak.count} × ${formLabel[stats.streak.result].toLowerCase()}`] as [string, string]] : []),
        ...(stats.biggestWin && best ? [['Mayor victoria', `${best.own}-${best.rival}`, stats.biggestWin.clubSide === 'home' ? `vs ${stats.biggestWin.away}` : `en ${stats.biggestWin.home}`] as [string, string, string]] : []),
      ]} />
      {stats.form.length > 0 && <p className="form-line">Últimos partidos: <FormBadges form={stats.form} /></p>}
    </section>

    {pending[0] && <section className="block"><Heading title="Próximo partido" /><div className="match-grid"><MatchCard match={pending[0]} showTeam={false} /></div></section>}
    <section className="block"><Heading title="Resultados" href={`/partidos?estado=resultados&equipo=${team.id}`} action="Ver en la agenda" /><MatchGrid matches={finished} teams={data.teams} showTeam={false} empty="Todavía no hay resultados." /></section>
    <section className="block"><Heading title="Calendario" />{pending.length > 1 ? <MatchList matches={pending.slice(1)} teams={[]} /> : <p className="empty">No quedan partidos por jugar.</p>}</section>
    <section className="block"><Heading title="Clasificación" /><Standings caption={caption || 'Clasificación'} rows={table?.rows ?? []} /></section>

    {team.playerStats && <>
      <section className="block"><Heading title="Estadísticas de jugadores" /><PlayerTable players={players} caption={`${team.name} · temporada ${data.seasons[0]?.name ?? ''}`} />
        <p className="note">Datos calculados a partir de las actas de la federación. Los minutos son aproximados (se calculan con los cambios y expulsiones del acta).</p></section>
      {groupTop.length > 0 && <section className="block"><Heading title="Goleadores del grupo" /><ScorersTable scorers={groupTop} caption={caption} /></section>}
    </>}

    {fvfLink && <p className="note"><a className="external" href={fvfLink}>Ficha del equipo en la Federación Vizcaína de Fútbol <ArrowUpRight size={14} /></a></p>}
  </>;
}
