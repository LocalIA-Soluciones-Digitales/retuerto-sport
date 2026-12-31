import { PREGUNTAS_INICIALES, type Contexto, type Enlace, type Respuesta, type Tema } from './asistente-tipos';
import { dateLabel } from './dates';
import { diaMadrid, sumarDias } from './gestion/formato';
import type { ClubData, Match, PlayerStat, Team } from './models';
import { squadUrl } from './navigation-links';
import { clubPlayers, playerUrl, type ClubPlayer } from './players';
import { awaitingResult, byDate, isFinished, isUpcoming } from './schedule';
import { SERVICIOS } from './servicios';
import { compareTeams } from './team-order';

/**
 * Asistente de preguntas frecuentes: reglas y palabras clave sobre los datos que ya publica la web.
 * No usa ningún modelo de IA ni servicio externo, así que no tiene coste ni inventa respuestas:
 * si no reconoce la pregunta, lo dice y propone otras.
 */

type Datos = Pick<ClubData, 'teams' | 'matches' | 'players' | 'tables' | 'competitions' | 'categories' | 'lineups'>;
interface Opciones {
  ahora?: number; contexto?: Contexto; favorito?: string;
  /** Jugador elegido en una lista: evita volver a preguntar si hay dos con el mismo nombre. */
  jugador?: string;
}

// Texto -------------------------------------------------------------------------
export const normalizar = (texto: string) => texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9/]+/g, ' ').trim();

/** Distancia de edición con transposiciones («partdio» → «partido» = 1). */
function distancia(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => i ? (j ? 0 : i) : j));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const parecida = (a: string, b: string) => a.length >= 5 && b.length >= 5 && Math.abs(a.length - b.length) <= 1 && distancia(a, b) <= 1;

/** Palabras que se corrigen si llevan una errata. */
const VOCABULARIO = ['partido', 'partidos', 'resultado', 'resultados', 'proximo', 'proxima', 'clasificacion', 'posicion', 'goleador', 'goleadores', 'instalar',
  'instalo', 'descargar', 'aplicacion', 'fisioterapeuta', 'fisioterapia', 'telefono', 'contacto', 'inscripcion', 'loteria', 'calendario', 'cadete', 'cadetes', 'juvenil', 'juveniles',
  'infantil', 'infantiles', 'alevin', 'alevines', 'benjamin', 'benjamines', 'aficionado', 'aficionados', 'primer', 'equipo', 'manana', 'sabado', 'domingo',
  'viernes', 'jueves', 'miercoles', 'martes', 'lunes', 'horario', 'entrenamiento', 'equipacion', 'tarjetas', 'minutos'];

/** Palabras corrientes de una pregunta: nunca son el nombre de un jugador. */
const COMUNES = new Set([...VOCABULARIO, ...`quiero saber ver abre abrir llevame llevar ensename plantilla alineacion titulares once convocatoria convocados encajado encajados encaja tenido ranking datos a al ante con contra cual cuales cuando cuanta cuantas cuanto cuantos de del desde dia dias dime donde e el ella en entre era eres es esa ese eso esta estan
  este esto estos fue fueron gustaria ha habia han has hasta hay hace hacer hacen hizo hola buenas buenos tardes noches gracias favor por porfa para pero podria puede puedo puedes que quien quienes quiero
  quisiera saber se ser si sido son su sus te tengo tiene tienen tu un una unos unas va van ver y ya yo lo la las los le les me mi mis nos o u como cita citas hora horas hoy ayer pasado pasada
  semana finde fin mes temporada liga ano retuerto sport sd club ultimo ultima ultimos ultimas gol goles goleo golazos metido metio mete marcado marco marca marcador lleva llevan llevamos anotado anotados anotar maximo
  mayor mas menos juega juegan jugar jugado jugara jugo jugamos jugador jugadores jugadora ganado gano ganaron perdio perdido perdieron empato empatado quedo quedaron quedado quedar quedamos partido puesto puntos tabla
  tarjeta amarillas rojas amarilla roja titular convocado estadisticas ficha minuto fisio hueco huecos libre libres disponible reservar pedir honor txiki regional senior filial chaval chico chica hijo hija
  todos todas toda todo tan muy bien mal algo alguien siguiente proximos proximas enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre app movil sabes
  pregunta puedas decir decirme cosas equipos categoria b c veces casa fuera campo rival`.split(/\s+/)]);

const corregir = (palabra: string) => {
  if (palabra.length < 6 || COMUNES.has(palabra)) return palabra;
  return VOCABULARIO.find(buena => parecida(palabra, buena)) ?? palabra;
};

// Fechas ------------------------------------------------------------------------
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const diaSemana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();
export interface Rango { desde: string; hasta: string }

/** Día o fin de semana del que habla la pregunta. `pasado`: «el sábado» es el anterior, no el siguiente. */
export function leerFecha(q: string, ahora: number, pasado = false): Rango | null {
  const hoy = diaMadrid(new Date(ahora));
  const uno = (dia: string) => ({ desde: dia, hasta: dia });
  if (/\bpasado manana\b/.test(q)) return uno(sumarDias(hoy, 2));
  if (/\bhoy\b/.test(q)) return uno(hoy);
  if (/\bayer\b/.test(q)) return uno(sumarDias(hoy, -1));
  if (/(?<!(por|de) la )\bmanana\b/.test(q)) return uno(sumarDias(hoy, 1));
  const numerica = q.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);
  const escrita = q.match(new RegExp(`\\b(\\d{1,2}) (?:de )?(${MESES.join('|')})\\b`));
  const soloDia = q.match(/\b(?:el|dia) (?:dia )?(\d{1,2})\b(?! (?:de )?(?:los|jornada))/);
  if (numerica || escrita || soloDia) {
    const d = Number((numerica ?? escrita ?? soloDia)![1]);
    const [ano, mesHoy] = hoy.split('-').map(Number);
    const mes = numerica ? Number(numerica[2]) : escrita ? MESES.indexOf(escrita[2]) + 1 : null;
    const montar = (y: number, m: number) => {
      const fecha = new Date(Date.UTC(y, m - 1, d, 12));
      return m >= 1 && m <= 12 && fecha.getUTCDate() === d ? fecha.toISOString().slice(0, 10) : null;
    };
    const fija = numerica?.[3] ? montar(Number(numerica[3]), mes!) : null;
    // Sin año (o sin mes) se toma la fecha más cercana en el sentido de la pregunta.
    const candidatas = mes ? [-1, 0, 1].map(n => montar(ano + n, mes)) : [-1, 0, 1, 2].map(n => {
      const total = ano * 12 + mesHoy - 1 + n;
      return montar(Math.floor(total / 12), total % 12 + 1);
    });
    const validas = candidatas.filter((dia): dia is string => Boolean(dia));
    const dia = fija ?? (pasado ? validas.filter(x => x <= hoy).at(-1) : validas.find(x => x >= hoy));
    return dia ? uno(dia) : null;
  }
  if (/\b(finde|fin de semana)\b/.test(q)) {
    const dow = diaSemana(hoy);
    // En sábado o domingo es el que está en curso.
    let sabado = dow === 0 ? sumarDias(hoy, -1) : sumarDias(hoy, 6 - dow);
    if ((pasado && dow !== 0 && dow !== 6) || /\b(pasado|ultimo)\b/.test(q)) sabado = sumarDias(sabado, -7);
    return { desde: sabado, hasta: sumarDias(sabado, 1) };
  }
  const nombre = DIAS.findIndex(dia => new RegExp(`\\b${dia}\\b`).test(q));
  if (nombre < 0) return null;
  const delta = (nombre - diaSemana(hoy) + 7) % 7;
  return uno(sumarDias(hoy, pasado && delta ? delta - 7 : delta));
}
export const diaLargo = (dia: string) => dateLabel(`${dia}T12:00:00Z`, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');

// Equipos y jugadores -------------------------------------------------------------
const CATEGORIAS: [string, RegExp][] = [
  ['juvenil', /\bjuvenil(es)?\b/], ['cadete', /\bcadetes?\b/], ['infantil', /\binfantil(es)?\b/],
  ['alevin', /\balevin(es)?\b/], ['benjamin', /\bbenjamin(es)?\b/], ['senior', /\b(senior|aficionados?|regional)\b/],
];

/** Equipos de los que habla la pregunta: uno si se concreta, varios si solo se dice la categoría o el año. */
export function buscarEquipos(q: string, equipos: Team[]): Team[] {
  if (/\b(primer equipo|primero|1er equipo)\b/.test(q)) return equipos.filter(t => t.id === 'primer-equipo');
  if (/\bfilial\b/.test(q)) return equipos.filter(t => t.id === 'aficionado-b');
  const categoria = CATEGORIAS.find(([, regla]) => regla.test(q))?.[0];
  const ano = q.match(/\b20\d{2}\b/)?.[0];
  const conAno = ano ? equipos.filter(t => t.name.includes(ano)) : [];
  const especial = /\btxiki\b/.test(q) ? 'Txiki' : /\bhonor\b/.test(q) ? 'Honor' : null;
  if (!categoria && !conAno.length && !especial) return [];
  let lista = conAno.length ? conAno : equipos;
  if (categoria) lista = lista.filter(t => t.categoryId === categoria);
  if (especial) lista = lista.filter(t => t.name.includes(especial));
  // La letra solo cuenta pegada a la categoría o al año: «a qué hora juega el cadete» no es el cadete A.
  const letra = q.match(/\b(?:juvenil|cadete|infantil|alevin|benjamin|aficionado|regional|senior|20\d{2}) ([abc])\b(?! (?:que|las|la|los|quien|donde|cuando))/)?.[1];
  if (letra) lista = lista.filter(t => t.name.endsWith(` ${letra.toUpperCase()}`) || (letra === 'a' && t.id === 'primer-equipo'));
  return lista;
}

/** Jugadores cuyo nombre coincide con más palabras de la pregunta. `sueltas`: palabras que no se reconocen. */
export function buscarJugadores(palabras: string[], jugadores: ClubPlayer[]) {
  const sueltas = palabras.filter(p => p.length >= 3 && !COMUNES.has(p) && !/^\d|\//.test(p));
  if (!sueltas.length) return { encontrados: [], sueltas };
  const nombres = jugadores.map(jugador => ({ jugador, partes: normalizar(jugador.name).split(' ') }));
  const mejores = (igual: (a: string, b: string) => boolean) => {
    const notas = nombres.map(({ jugador, partes }) => ({ jugador, nota: sueltas.filter(p => partes.some(parte => igual(p, parte))).length }));
    const max = Math.max(0, ...notas.map(n => n.nota));
    return { max, lista: max ? notas.filter(n => n.nota === max).map(n => n.jugador) : [] };
  };
  const exactos = mejores((a, b) => a === b);
  if (exactos.max === sueltas.length) return { encontrados: exactos.lista, sueltas };
  const aproximados = mejores((a, b) => a === b || parecida(a, b));
  return { encontrados: aproximados.max > exactos.max ? aproximados.lista : exactos.lista, sueltas };
}

// Respuestas ----------------------------------------------------------------------
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const rivalDe = (m: Match) => m.clubSide === 'home' ? m.away : m.home;
const fechaLarga = (iso: string) => dateLabel(iso, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');
const cuando = (m: Match) => m.date
  ? fechaLarga(m.date) + (m.timeTbd ? ' (hora por confirmar)' : ` a las ${dateLabel(m.date, { hour: '2-digit', minute: '2-digit' })}`)
  : 'fecha por confirmar';
const campo = (m: Match) => m.venue && m.venue !== 'Por confirmar' ? ` · ${m.venue.replace(/\.$/, '')}` : '';
const encuentro = (m: Match) => `${m.clubSide === 'home' ? 'en casa contra' : 'fuera contra'} ${rivalDe(m)}`;
const urlPartido = (m: Match) => `/partidos/${m.id}`;
const verPartido = (m: Match): Enlace => ({ label: 'Ver el partido', href: urlPartido(m) });
const verEquipo = (t: Team): Enlace => ({ label: t.name, href: `/equipos/${t.id}` });
const nombreDe = (datos: Datos, id: string) => datos.teams.find(t => t.id === id)?.name ?? 'Retuerto';
function balance(m: Match) {
  const [propio, rival] = m.clubSide === 'home' ? [m.score!.home, m.score!.away] : [m.score!.away, m.score!.home];
  return propio > rival ? 'Victoria' : propio < rival ? 'Derrota' : 'Empate';
}
const marcador = (m: Match) => `${m.home} ${m.score!.home} - ${m.score!.away} ${m.away}`;
const enRango = (m: Match, r: Rango) => Boolean(m.date) && diaMadrid(new Date(m.date!)) >= r.desde && diaMadrid(new Date(m.date!)) <= r.hasta;
const rangoTexto = (r: Rango) => r.desde === r.hasta ? `el ${diaLargo(r.desde)}` : `el fin de semana del ${diaLargo(r.desde)}`;
const MAX = 20;

/** Partidos contra un rival concreto: «contra el Lekeitio». */
function contraRival(q: string, partidos: Match[]) {
  const nombre = q.match(/\b(?:contra|ante|frente a)\b (?:el |la |al )?(.+)$/)?.[1];
  const palabras = nombre?.split(' ').filter(p => p.length >= 4 && !COMUNES.has(p)) ?? [];
  if (!palabras.length) return null;
  const nombreRival = palabras.join(' ');
  return { nombreRival, partidos: partidos.filter(m => { const rival = normalizar(rivalDe(m)).split(' '); return palabras.every(p => rival.some(r => r === p || parecida(r, p))); }) };
}

function proximos(datos: Datos, equipos: Team[], partidos: Match[], rango: Rango | null, ahora: number): Respuesta {
  const futuros = partidos.filter(m => isUpcoming(m, ahora)).sort(byDate);
  if (rango) {
    const lista = partidos.filter(m => m.status !== 'postponed' && enRango(m, rango)).sort(byDate);
    const quien = equipos.length === 1 ? `de ${equipos[0].name}` : 'del club';
    if (!lista.length) {
      const siguiente = futuros[0];
      return { texto: `No hay partidos publicados ${quien} para ${rangoTexto(rango)}.${siguiente ? ` El siguiente es el ${cuando(siguiente)}: ${nombreDe(datos, siguiente.teamId)}, ${encuentro(siguiente)}.` : ''}`, enlaces: siguiente ? [verPartido(siguiente)] : [{ label: 'Ver el calendario', href: '/partidos' }] };
    }
    return {
      texto: `${plural(lista.length, 'partido', 'partidos')} para ${rangoTexto(rango)}:`,
      lineas: lista.slice(0, MAX).map(m => ({ titulo: nombreDe(datos, m.teamId), detalle: m.score ? marcador(m) : `${encuentro(m)} · ${cuando(m)}${campo(m)}`, href: urlPartido(m) })),
      enlaces: [{ label: 'Ver todos los partidos', href: '/partidos' }],
    };
  }
  if (equipos.length === 1) {
    const equipo = equipos[0], m = futuros[0];
    const enlaces = [...(m ? [verPartido(m)] : []), verEquipo(equipo), { label: 'Añadir al calendario', href: `/calendario/${equipo.id}.ics` }];
    return { texto: m ? `${equipo.name} juega el ${cuando(m)}, ${encuentro(m)}${campo(m)}.` : `${equipo.name} no tiene ahora mismo ningún partido con fecha publicada.`, enlaces };
  }
  const lista = equipos.length ? equipos.map(t => ({ t, m: futuros.find(m => m.teamId === t.id) })) : futuros.slice(0, 8).map(m => ({ t: datos.teams.find(t => t.id === m.teamId), m }));
  if (!lista.some(({ m }) => m)) return { texto: 'Ahora mismo no hay partidos con fecha publicada.', enlaces: [{ label: 'Ver partidos', href: '/partidos' }] };
  return {
    texto: equipos.length ? 'Estos son sus próximos partidos:' : 'Estos son los próximos partidos del club. Dime un equipo si quieres uno concreto.',
    lineas: lista.map(({ t, m }) => ({ titulo: t?.name ?? 'Retuerto', detalle: m ? `${encuentro(m)} · ${cuando(m)}${campo(m)}` : 'Sin partidos con fecha', href: m ? urlPartido(m) : undefined })),
    enlaces: [{ label: 'Ver todos los partidos', href: '/partidos' }],
  };
}

function resultados(datos: Datos, equipos: Team[], partidos: Match[], rango: Rango | null, ahora: number): Respuesta {
  const jugados = partidos.filter(isFinished).sort((a, b) => byDate(b, a));
  const enlaces = [{ label: 'Ver todos los resultados', href: '/partidos' }];
  if (rango) {
    const lista = partidos.filter(m => enRango(m, rango) && (m.score || awaitingResult(m, ahora))).sort(byDate);
    if (!lista.length) {
      // Un equipo concreto: se enseñan los partidos de antes y después de ese día, por si la fecha no era exacta.
      if (equipos.length === 1) {
        const antes = jugados.find(m => diaMadrid(new Date(m.date!)) < rango.desde);
        const despues = jugados.filter(m => diaMadrid(new Date(m.date!)) > rango.hasta).at(-1);
        const cerca = [antes, despues].filter((m): m is Match => Boolean(m));
        if (cerca.length) return {
          texto: `${equipos[0].name} no jugó ${rangoTexto(rango)}. Sus partidos más cercanos a esa fecha:`,
          lineas: cerca.map(m => ({ titulo: fechaLarga(m.date!), detalle: `${marcador(m)} · ${balance(m)}`, href: urlPartido(m) })),
          enlaces: [verEquipo(equipos[0])],
        };
      }
      const ultimo = jugados[0];
      return { texto: `No hubo partidos ${equipos.length === 1 ? `de ${equipos[0].name}` : 'del club'} ${rangoTexto(rango)}.${ultimo ? ` El último resultado es ${marcador(ultimo)} (${nombreDe(datos, ultimo.teamId)}${ultimo.date ? `, ${fechaLarga(ultimo.date)}` : ''}).` : ''}`, enlaces };
    }
    if (lista.length === 1 && lista[0].score) {
      const m = lista[0];
      return { texto: `${nombreDe(datos, m.teamId)}, ${fechaLarga(m.date!)}: ${marcador(m)}. ${balance(m)}.`, enlaces: [verPartido(m)], sugerencias: [{ label: '¿Quién marcó?', pregunta: '¿Quién marcó en ese partido?' }], contexto: { partido: m.id } };
    }
    return { texto: `Resultados ${rangoTexto(rango).replace(/^el /, 'del ')}:`, lineas: lista.slice(0, MAX).map(m => ({ titulo: nombreDe(datos, m.teamId), detalle: m.score ? `${marcador(m)} · ${balance(m)}` : `${encuentro(m)} · la federación aún no ha publicado el resultado`, href: urlPartido(m) })), enlaces };
  }
  if (equipos.length === 1) {
    const m = jugados[0], equipo = equipos[0];
    if (!m) return { texto: `Todavía no hay resultados de ${equipo.name}.`, enlaces: [verEquipo(equipo)] };
    const pendiente = partidos.filter(x => awaitingResult(x, ahora) && byDate(x, m) > 0).sort(byDate).at(-1);
    return {
      texto: `Último resultado de ${equipo.name}: ${marcador(m)}. ${balance(m)}, ${m.date ? fechaLarga(m.date) : `jornada ${m.round}`}.${pendiente ? ` Después tenía otro partido (${encuentro(pendiente)}), pero la federación aún no ha publicado el resultado.` : ''}`,
      enlaces: [verPartido(m), verEquipo(equipo)],
      sugerencias: [{ label: '¿Quién marcó?', pregunta: '¿Quién marcó en ese partido?' }], contexto: { partido: m.id },
    };
  }
  const lista = equipos.length ? equipos.flatMap(t => jugados.find(m => m.teamId === t.id) ?? []) : jugados.slice(0, 8);
  if (!lista.length) return { texto: 'Todavía no hay resultados publicados.', enlaces };
  return { texto: 'Estos son los últimos resultados:', lineas: lista.map(m => ({ titulo: nombreDe(datos, m.teamId), detalle: `${marcador(m)} · ${balance(m)}`, href: urlPartido(m) })), enlaces };
}

function clasificacion(datos: Datos, equipos: Team[]): Respuesta {
  const fila = (t: Team) => {
    const tabla = datos.tables.find(x => x.competitionId === t.competitionId);
    return { t, total: tabla?.rows.length ?? 0, row: tabla?.rows.find(r => r.teamId === t.id) };
  };
  if (equipos.length === 1) {
    const { t, total, row } = fila(equipos[0]);
    if (!row) return { texto: `Todavía no hay clasificación publicada para ${t.name}.`, enlaces: [verEquipo(t)] };
    const competicion = datos.competitions.find(c => c.id === t.competitionId);
    return {
      texto: `${t.name} va ${row.position}.º de ${total}${competicion ? ` en ${[competicion.name, competicion.groupName].filter(Boolean).join(', ')}` : ''}, con ${plural(row.points, 'punto', 'puntos')}: ${plural(row.won, 'victoria', 'victorias')}, ${plural(row.drawn, 'empate', 'empates')} y ${plural(row.lost, 'derrota', 'derrotas')}. ${plural(row.for, 'gol', 'goles')} a favor y ${row.against} en contra.`,
      enlaces: [verEquipo(t)],
    };
  }
  return {
    texto: 'Así van en la clasificación:',
    lineas: (equipos.length ? equipos : datos.teams).map(fila).map(({ t, total, row }) => ({ titulo: t.name, detalle: row ? `${row.position}.º de ${total} · ${plural(row.points, 'punto', 'puntos')}` : 'Sin tabla publicada', href: `/equipos/${t.id}` })),
    enlaces: [{ label: 'Ver equipos', href: '/equipos' }],
  };
}

const ACTAS = 'según las actas publicadas';
function fichaJugador(p: ClubPlayer, tema: Tema): Respuesta {
  const enlaces = [{ label: `Ficha de ${p.name}`, href: playerUrl(p.id) }];
  const { goals, played, minutes, penaltyGoals, yellow, red } = p.total;
  // La federación no publica los goleadores de benjamines: «0 goles» sería falso.
  const sinGoles = p.teams.every(t => t.categoryId === 'benjamin');
  const equipos = p.teams.map(t => t.name).join(' y ');
  if (tema === 'goles') {
    if (sinGoles) return { texto: `La federación no publica quién marca en benjamines, así que no puedo decirte los goles de ${p.name} (${equipos}).`, enlaces };
    return { texto: `${p.name} (${equipos}) lleva ${plural(goals, 'gol', 'goles')} en ${plural(played, 'partido', 'partidos')}${penaltyGoals ? `, ${penaltyGoals} de penalti` : ''}, ${ACTAS}.`, enlaces };
  }
  return { texto: `${p.name} (${equipos}): ${plural(played, 'partido jugado', 'partidos jugados')}, unos ${minutes} minutos, ${sinGoles ? '' : `${plural(goals, 'gol', 'goles')}, `}${plural(yellow + red, 'tarjeta', 'tarjetas')}, ${ACTAS}.`, enlaces };
}

function goleadores(datos: Datos, equipos: Team[]): Respuesta {
  const ids = new Set(equipos.map(t => t.id));
  if (equipos.length && equipos.every(t => t.categoryId === 'benjamin')) return { texto: 'La federación no publica quién marca los goles en benjamines.', enlaces: equipos.slice(0, 3).map(verEquipo) };
  const lista = clubPlayers(datos).map(p => ({ p, goles: p.stats.filter(s => !ids.size || ids.has(s.teamId)).reduce((n, s) => n + s.goals, 0) }))
    .filter(x => x.goles > 0).sort((a, b) => b.goles - a.goles).slice(0, 5);
  const unico = equipos.length === 1 ? equipos[0] : null;
  const row = unico && datos.tables.find(t => t.competitionId === unico.competitionId)?.rows.find(r => r.teamId === unico.id);
  const total = row ? `${unico!.name} ha marcado ${plural(row.for, 'gol', 'goles')} en liga. ` : '';
  if (!lista.length) return { texto: `${total}Todavía no hay goleadores publicados.`, enlaces: unico ? [verEquipo(unico)] : [] };
  return {
    texto: `${total}Máximos goleadores${unico ? '' : equipos.length ? ' de la categoría' : ' del club'}, ${ACTAS}:`,
    lineas: lista.map(({ p, goles }) => ({ titulo: p.name, detalle: `${plural(goles, 'gol', 'goles')} · ${p.team.name}`, href: playerUrl(p.id) })),
    enlaces: [{ label: 'Ver estadísticas', href: '/estadisticas' }],
  };
}

type Medida = 'minutes' | 'played' | 'yellow' | 'red' | 'cards';
/** «¿Quién ha jugado más minutos en el cadete B?», «¿quién tiene más tarjetas?». */
function ranking(datos: Datos, equipos: Team[], medida: Medida): Respuesta {
  const ids = new Set(equipos.map(t => t.id));
  const nombre: Record<Medida, [string, string, string]> = {
    minutes: ['Más minutos', 'minuto', 'minutos'], played: ['Más partidos jugados', 'partido', 'partidos'],
    yellow: ['Más tarjetas amarillas', 'amarilla', 'amarillas'], red: ['Más tarjetas rojas', 'roja', 'rojas'], cards: ['Más tarjetas', 'tarjeta', 'tarjetas'],
  };
  const valor = (s: PlayerStat) => medida === 'played' ? s.starts + s.subIn : medida === 'cards' ? s.yellow + s.red : s[medida];
  const lista = clubPlayers(datos).map(p => ({ p, n: p.stats.filter(s => !ids.size || ids.has(s.teamId)).reduce((n, s) => n + valor(s), 0) }))
    .filter(x => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 5);
  const [titulo, uno, varios] = nombre[medida];
  const enlaces = [equipos.length === 1 ? verEquipo(equipos[0]) : { label: 'Ver estadísticas', href: '/estadisticas' }];
  if (!lista.length) return { texto: `No hay datos de ${varios} en las actas publicadas.`, enlaces };
  return { texto: `${titulo}${equipos.length === 1 ? ` en ${equipos[0].name}` : equipos.length ? ' en la categoría' : ' del club'}, ${ACTAS}:`, lineas: lista.map(({ p, n }) => ({ titulo: p.name, detalle: `${plural(n, uno, varios)} · ${p.team.name}`, href: playerUrl(p.id) })), enlaces };
}

/** Goleadores o alineación de un partido concreto, según su acta. */
function delPartido(datos: Datos, m: Match, que: 'goles' | 'alineacion'): Respuesta {
  const cabecera = `${nombreDe(datos, m.teamId)}, ${m.date ? fechaLarga(m.date) : `jornada ${m.round}`}: ${m.score ? marcador(m) : encuentro(m)}.`;
  const acta = datos.lineups?.find(l => l.matchId === (m.externalId ?? m.id) && l.teamId === m.teamId);
  const enlaces = [verPartido(m)], contexto = { partido: m.id };
  if (!acta) return { texto: `${cabecera} El acta de este partido no está publicada.`, enlaces, contexto };
  if (que === 'alineacion') return { texto: `${cabecera} Titulares: ${acta.players.filter(p => p.starter).map(p => p.name).join(', ')}.`, enlaces, contexto };
  const goles = m.clubSide === 'home' ? m.score?.home : m.score?.away;
  if (goles === 0) return { texto: `${cabecera} El Retuerto no marcó en este partido.`, enlaces, contexto };
  const autores = acta.players.map(p => ({ p, suyos: p.goals.filter(g => g.type !== 'own') })).filter(x => x.suyos.length);
  if (!autores.length) return { texto: `${cabecera} El acta no dice quién marcó.`, enlaces, contexto };
  return {
    texto: `${cabecera} Marcaron:`, enlaces, contexto,
    lineas: autores.map(({ p, suyos }) => ({ titulo: p.name, detalle: suyos.map(g => `${g.minute ? `minuto ${g.minute}` : 'gol'}${g.type === 'penalty' ? ' (penalti)' : ''}`).join(', '), href: datos.players.some(x => x.playerId === p.playerId) ? playerUrl(p.playerId) : undefined })),
  };
}

const deServicio = (slug: string): Respuesta => {
  const s = SERVICIOS.find(x => x.slug === slug)!;
  return { texto: s.intro + (s.nota ? ` ${s.nota}` : ''), enlaces: [s.cta, ...(s.otra ? [s.otra] : [])] };
};
const CONTACTO: Enlace[] = [
  { label: 'Fútbol federado: 665 71 05 82', href: 'tel:+34665710582' },
  { label: 'Fútbol escolar: 688 61 71 90', href: 'tel:+34688617190' },
  { label: 'Escribir un correo', href: 'mailto:retuertosport@hotmail.com' },
];

/** Preguntas frecuentes de respuesta fija. Gana la primera que encaje. */
const FAQ: { regla: RegExp; respuesta: () => Respuesta }[] = [
  { regla: /\b(entren\w*)\b/, respuesta: () => ({ texto: 'Los horarios de entrenamiento no están publicados en la web. Pregunta en el club, de lunes a viernes de 18:00 a 20:00.', enlaces: CONTACTO }) },
  { regla: /\b(loteria|participaciones|decimos?)\b/, respuesta: () => deServicio('loteria') },
  { regla: /\b(soci[oa]s?|carnet|abonad\w*)\b/, respuesta: () => deServicio('socios') },
  { regla: /\b(tienda|equipacion\w*|camisetas?|chandal|ropa|tallas?)\b/, respuesta: () => deServicio('tienda') },
  { regla: /\b(campus|torneos?|eventos?|actividades)\b/, respuesta: () => deServicio('eventos') },
  { regla: /\b(inscrib\w*|inscripcion\w*|apuntar\w*|apunto|plazas?|matricul\w*|fichar)\b|\bjugar en el (retuerto|club)\b/, respuesta: () => deServicio('jugar') },
  { regla: /\b(pagar|pagos?|cuotas?|recibos?|precio|cuanto (cuesta|vale))\b/, respuesta: () => ({ texto: 'Los recibos y cuotas de tu familia están en «Mi club» → Pagos. Si quieres saber el importe de una cuota, pregunta en el club.', enlaces: [{ label: 'Ver mis pagos', href: '/mi-club/pagos' }, ...CONTACTO] }) },
  { regla: /\b(mi club|contrasena|iniciar sesion|acceder|acceso|entrar|cuenta|registr\w*)\b/, respuesta: () => ({ texto: '«Mi club» es la zona de las familias: citas de fisio, pagos, lotería, tienda y actividades. Entra con el email que diste al club y te llegará un enlace, sin contraseña. Si no te llega, puede que el club tenga otro email tuyo: avísanos.', enlaces: [{ label: 'Entrar en Mi club', href: '/acceso' }, CONTACTO[2]] }) },
  { regla: /\b(favorit\w*|estrella)\b/, respuesta: () => ({ texto: 'Pulsa la estrella junto a un equipo en «Equipos» o en su ficha. La portada te enseñará su próximo partido, su último resultado y su puesto. Solo puede haber uno.', enlaces: [{ label: 'Elegir equipo', href: '/equipos' }] }) },
  { regla: /\b(modo oscuro|tema|oscuro)\b/, respuesta: () => ({ texto: 'Puedes elegir tema claro, oscuro o el de tu dispositivo en Ajustes.', enlaces: [{ label: 'Ir a Ajustes', href: '/ajustes' }] }) },
  { regla: /\b(calendario)\b/, respuesta: () => ({ texto: 'Puedes guardar en el calendario del móvil todos los partidos de un equipo: entra en la guía para familias y pulsa «Añadir al calendario» en el tuyo.', enlaces: [{ label: 'Guía para familias', href: '/club#familias' }, { label: 'Ver partidos', href: '/partidos' }] }) },
  { regla: /\b(ibarreta|direccion|como llegar|como se llega|donde esta (el campo|el club)|donde (jugais|jugamos))\b/, respuesta: () => ({ texto: 'Los partidos en casa se juegan en el campo de Ibarreta (hierba artificial): Jose Vara Kalea, 2, 48903 Barakaldo.', enlaces: [{ label: 'Cómo llegar', href: 'https://www.google.com/maps/search/?api=1&query=Campo+de+f%C3%BAtbol+de+Ibarreta+Jose+Vara+Kalea+2+Barakaldo' }] }) },
  { regla: /\b(directiva|president\w*|coordinador\w*|organigrama)\b/, respuesta: () => ({ texto: 'La directiva y la coordinación del club están en la página del club.', enlaces: [{ label: 'Quién es quién', href: '/club#directiva' }] }) },
  { regla: /\b(historia|fundacion|fundo|fundado)\b/, respuesta: () => ({ texto: 'La SD Retuerto Sport se fundó en 1923 en el barrio de Retuerto, en Barakaldo. Ha jugado dos etapas en Tercera División, tras los ascensos de 2009 y 2013.', enlaces: [{ label: 'Historia del club', href: '/club' }] }) },
  { regla: /\b(noticias?|anuncios?|novedades)\b/, respuesta: () => ({ texto: 'Las novedades del club se publican en Anuncios.', enlaces: [{ label: 'Ver anuncios', href: '/anuncios' }] }) },
  { regla: /\b(contact\w*|telefonos?|llamar|llamo|correo|email|mail|escribir|whatsapp|horario de atencion|oficina|hablar con)\b/, respuesta: () => ({ texto: 'El club atiende de lunes a viernes, de 18:00 a 20:00. Fútbol federado es de infantiles a aficionados; fútbol escolar, benjamines y alevines.', enlaces: CONTACTO }) },
];

/** Temas con datos. El orden decide si encajan varios. */
const TEMAS: [Tema, RegExp][] = [
  ['instalar', /\b(instal\w*|descarg\w*|bajar\w*|pantalla de inicio|app|aplicacion|play store|app store)\b/],
  ['fisio', /\b(fisio\w*|lesion\w*)\b/],
  ['clasificacion', /\bcuant[oa]s (partidos |veces )?(ha |han |lleva )?(gan|perd|empat)|\bencaj\w*|\b(clasificacion|puestos?|posicion|tabla|puntos|lider|como van?|ascens\w*|descens\w*)\b/],
  ['goles', /\b(gol|goles|golead\w*|goleo|pichichi|marcado|metido|metio|mete|anotado|marco)\b/],
  ['jugador', /\b(minutos|tarjetas?|amarillas?|rojas?|estadisticas|ficha|titular|partidos (ha jugado|lleva))\b/],
  ['resultado', /\b(resultados?|qued(o|aron|ado|amos)|gan(o|aron|ado|amos)|perd(io|ieron|ido|imos)|empat\w*|marcador|ultimos? partidos?|jugo|jugaron)\b/],
  ['proximo', /\b(proxim[oa]s?|siguientes?|jueg(a|an|o)|jugamos|jugar(a|an)?|partidos?|a que hora|cuando|donde|hoy|manana|finde|fin de semana)\b/],
];

const NO_ENTIENDO: Respuesta = {
  texto: 'No he entendido la pregunta. Puedo ayudarte con partidos, resultados, clasificación, goles de un jugador, citas de fisio, cómo instalar la app o cómo contactar con el club.',
  sugerencias: PREGUNTAS_INICIALES,
};

export function responder(pregunta: string, datosClub: Datos, { ahora = Date.now(), contexto = {}, favorito, jugador }: Opciones = {}): Respuesta {
  const datos: Datos = { ...datosClub, teams: [...datosClub.teams].sort(compareTeams(datosClub.categories)) };
  const palabras = normalizar(pregunta).split(' ').filter(Boolean).map(corregir);
  const q = palabras.join(' ');
  if (!q) return NO_ENTIENDO;
  if (/^((muchas )?gracias|genial|perfecto|vale|ok|agur)\b/.test(q) && palabras.length <= 4) return { texto: '¡A ti! Aúpa Retuerto.', contexto };
  if (/^(hola|buenas|buenos dias|kaixo|aupa|egun on|que sabes hacer|que puedes hacer|ayuda)( (buenas|tardes|noches|dias))*$/.test(q)) return { texto: '¡Aúpa! Pregúntame por un equipo, un jugador, el fisio o la app.', sugerencias: PREGUNTAS_INICIALES };

  const equipos = buscarEquipos(q, datos.teams);
  // «Infantil A» no existe: se dice y se ofrecen los que hay, con la misma pregunta.
  const dicho = q.match(/\b(?:juvenil|cadete|infantil|alevin|benjamin|aficionado|senior|regional)(?:es|s)?\b(?: (?:de )?20\d{2})?(?: (?:honor|txiki|[abc])\b(?! (?:que|las|la|los|quien|donde|cuando)))?/)?.[0];
  if (!equipos.length && dicho) {
    const categoria = CATEGORIAS.find(([, regla]) => regla.test(dicho))?.[0];
    const hay = datos.teams.filter(t => t.categoryId === categoria);
    if (hay.length) return {
      texto: `Esta temporada no hay ningún equipo «${dicho.replace(/^./, c => c.toUpperCase()).replace(/ ([abc])$/, (_, l: string) => ` ${l.toUpperCase()}`)}». ¿Cuál de estos es?`,
      sugerencias: hay.map(t => ({ label: t.name, pregunta: q.replace(dicho, t.name) })),
    };
  }
  const jugadores = clubPlayers(datos);
  const temaClaro = TEMAS.find(([, regla]) => regla.test(q))?.[0];

  if (temaClaro === 'instalar') return { texto: 'La web se guarda en el móvil como una app: icono en la pantalla de inicio y pantalla completa. No hay que buscarla en ninguna tienda.', instalar: true, enlaces: [{ label: 'Más sobre la app', href: '/ajustes' }] };
  if (temaClaro === 'fisio' || (/\bcitas?\b/.test(q) && !equipos.length) || (contexto.tema === 'fisio' && !equipos.length && leerFecha(q, ahora) && !/\b(jueg|partido|resultado)/.test(q))) {
    const dia = leerFecha(q, ahora)?.desde ?? null;
    return {
      texto: '', contexto: { tema: 'fisio' },
      fisio: { dia, citas: /\b(mis? citas?|(tengo|tenemos) (la |una )?cita|cuando tengo|proxima cita)\b/.test(q), palabras },
    };
  }
  // «¿Cuánto cuesta…?», «hacerse socio»… van antes que los partidos, salvo que se hable de un equipo («calendario del cadete A»).
  if (!jugador && temaClaro !== 'goles' && temaClaro !== 'jugador' && (!equipos.length || /\b(entren\w*|cuotas?|inscrib\w*|inscripcion\w*|apuntar\w*)\b/.test(q))) {
    const faq = FAQ.find(({ regla }) => regla.test(q));
    if (faq) return faq.respuesta();
  }

  const alineacion = /\b(alineacion|titulares|once|convocad\w*|convocatoria)\b/.test(q);
  const pasado = temaClaro === 'resultado' || temaClaro === 'goles' || alineacion;
  const rango = leerFecha(q, ahora, pasado);
  const rival = contraRival(q, datos.matches);
  const { encontrados: porNombre, sueltas } = rival ? { encontrados: [], sueltas: [] } : buscarJugadores(palabras, jugadores);
  const elegido = jugadores.find(p => p.id === jugador);
  let encontrados = elegido ? [elegido] : porNombre;
  if (encontrados.length > 1 && equipos.length) {
    const delEquipo = encontrados.filter(p => p.teams.some(t => equipos.includes(t)));
    if (delEquipo.length) encontrados = delEquipo;
  }

  // Jugadores: por nombre, o el último del que se habló («¿y cuántos minutos?»).
  const temaJugador: Tema = temaClaro === 'goles' || (!temaClaro && contexto.tema === 'goles') ? 'goles' : 'jugador';
  const recordado = !encontrados.length && !sueltas.length && !equipos.length && !/\b(quien|quienes|maximos?|goleador\w*|pichichi|equipo|club)\b/.test(q)
    && (temaClaro === 'goles' || temaClaro === 'jugador') ? jugadores.find(p => p.id === contexto.jugador) : undefined;
  if (recordado) encontrados = [recordado];
  if (encontrados.length === 1 && temaClaro !== 'clasificacion') {
    const p = encontrados[0];
    // «¿Cuándo juega Julen Zarate?» → el próximo partido de su equipo.
    if (temaClaro === 'proximo' || temaClaro === 'resultado') {
      const partidos = datos.matches.filter(m => m.teamId === p.team.id);
      const r = temaClaro === 'proximo' ? proximos(datos, [p.team], partidos, rango, ahora) : resultados(datos, [p.team], partidos, rango, ahora);
      return { ...r, texto: `${p.name} juega en ${p.team.name}. ${r.texto}`, contexto: { tema: temaClaro, equipo: p.team.id, jugador: p.id } };
    }
    return { ...fichaJugador(p, temaJugador), contexto: { tema: temaJugador, jugador: p.id, equipo: p.team.id } };
  }
  if (encontrados.length > 1) {
    const opciones = encontrados.slice(0, 6);
    return {
      texto: encontrados.length > 6 ? `Hay ${encontrados.length} jugadores que coinciden. Escribe también el apellido, o elige uno de estos:` : '¿A quién te refieres?',
      sugerencias: opciones.map(p => ({ label: `${p.name} · ${p.team.name}`, pregunta: temaJugador === 'goles' ? `¿Cuántos goles lleva ${p.name}?` : `Estadísticas de ${p.name}`, jugador: p.id })),
      contexto: { tema: temaJugador },
    };
  }
  if (sueltas.length && !equipos.length && (temaClaro === 'goles' || temaClaro === 'jugador')) {
    return { texto: `No encuentro a nadie que se llame «${sueltas.join(' ')}» en las actas de esta temporada. Prueba con el nombre y un apellido.`, enlaces: [{ label: 'Buscar jugadores', href: '/estadisticas?vista=jugadores' }] };
  }

  // «¿Y el cadete B?» conserva el tema anterior; un equipo a secas, su próximo partido.
  const seguido = contexto.tema && !['fisio', 'instalar', 'jugador'].includes(contexto.tema) ? contexto.tema : 'proximo';
  const tema = temaClaro ?? (equipos.length ? seguido : rival ? 'proximo' : rango ? (contexto.tema === 'resultado' ? 'resultado' : 'proximo') : undefined);
  if (!tema) return NO_ENTIENDO;

  // Sin equipo en la pregunta: el último del que se habló o, si no hay, el favorito.
  const deTodos = /\b(todos|todas|equipos|partidos|resultados|club|quien|goleadores|maximo)\b/.test(q) || Boolean(rango) || Boolean(rival);
  const previo = deTodos ? undefined : datos.teams.find(t => t.id === contexto.equipo) ?? datos.teams.find(t => t.id === favorito);
  const elegidos = equipos.length ? equipos : previo ? [previo] : [];
  const nuevo: Contexto = { tema, ...(elegidos.length === 1 ? { equipo: elegidos[0].id } : {}) };
  const ids = new Set(elegidos.map(t => t.id));
  let partidos = ids.size ? datos.matches.filter(m => ids.has(m.teamId)) : datos.matches;

  if (rival) {
    partidos = partidos.filter(m => rival.partidos.includes(m));
    if (!partidos.length) return { texto: `No encuentro partidos contra «${rival.nombreRival}»${elegidos.length === 1 ? ` de ${elegidos[0].name}` : ''} esta temporada.`, enlaces: [{ label: 'Ver partidos', href: '/partidos' }], contexto: nuevo };
    if (!rango && !alineacion && tema !== 'goles') {
      const lista = [...partidos].sort(byDate).slice(0, MAX);
      return {
        texto: 'Partidos contra ese rival esta temporada:',
        lineas: lista.map(m => ({ titulo: nombreDe(datos, m.teamId), detalle: m.score ? `${marcador(m)} · ${balance(m)}` : `${encuentro(m)} · ${cuando(m)}${campo(m)}`, href: urlPartido(m) })),
        enlaces: lista.length === 1 ? [verPartido(lista[0])] : [{ label: 'Ver partidos', href: '/partidos' }], contexto: nuevo,
      };
    }
  }
  // Un partido concreto: el del día o el rival que se diga, el último o el que se acaba de enseñar.
  if ((tema === 'goles' || alineacion) && !/\b(maximo|temporada|goleador|pichichi)\b/.test(q)) {
    const dePartido = /\b(ese|este|el|ultimo) (ultimo )?partido\b/.test(q);
    const jugados = partidos.filter(m => m.score && (!rango || enRango(m, rango))).sort((a, b) => byDate(b, a));
    const mostrado = !equipos.length && !rango && !rival && !/\bultimo\b/.test(q) ? datos.matches.find(m => m.id === contexto.partido) : undefined;
    const m = mostrado && (dePartido || alineacion) ? mostrado : elegidos.length === 1 && (rango || rival || dePartido || alineacion) ? jugados[0] : undefined;
    if (m) { const r = delPartido(datos, m, alineacion ? 'alineacion' : 'goles'); return { ...r, contexto: { tema, equipo: m.teamId, ...r.contexto } }; }
    if (elegidos.length === 1 && rango) return { ...resultados(datos, elegidos, partidos, rango, ahora), contexto: nuevo };
  }
  if (/\b(plantilla|jugadores)\b/.test(q) && elegidos.length === 1) {
    const n = jugadores.filter(p => p.teams.some(t => t.id === elegidos[0].id)).length;
    return { texto: `${elegidos[0].name} tiene ${plural(n, 'jugador', 'jugadores')} en las actas de esta temporada.`, enlaces: [{ label: 'Ver la plantilla', href: squadUrl(elegidos[0].id) }], contexto: nuevo };
  }
  if (tema === 'jugador' && /\b(quien|quienes|mas|ranking)\b/.test(q)) {
    const medida: Medida = /\bamarillas?\b/.test(q) ? 'yellow' : /\brojas?\b/.test(q) ? 'red' : /\btarjetas?\b/.test(q) ? 'cards' : /\bpartidos\b/.test(q) ? 'played' : 'minutes';
    return { ...ranking(datos, elegidos, medida), contexto: nuevo };
  }
  if (tema === 'jugador' && equipos.length) return { ...clasificacion(datos, equipos), contexto: { ...nuevo, tema: 'clasificacion' } };
  if (tema === 'jugador') return { texto: 'Dime el nombre y un apellido del jugador y te digo sus partidos, minutos, goles y tarjetas.', enlaces: [{ label: 'Buscar jugadores', href: '/estadisticas?vista=jugadores' }], contexto: nuevo };
  const respuesta = tema === 'goles' ? goleadores(datos, elegidos)
    : tema === 'clasificacion' ? clasificacion(datos, elegidos)
      : tema === 'resultado' ? resultados(datos, elegidos, partidos, rango, ahora)
        : proximos(datos, elegidos, partidos, rango, ahora);
  return { ...respuesta, contexto: { ...nuevo, ...respuesta.contexto } };
}
