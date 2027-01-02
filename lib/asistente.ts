import { parecidas } from './asistente-ayuda';
import { CONTACTO, FAQ, FIJAS } from './asistente-faq';
import { PREGUNTAS_INICIALES, type Contexto, type Enlace, type Respuesta, type Tema } from './asistente-tipos';
import { dateLabel } from './dates';
import { diaMadrid, sumarDias } from './gestion/formato';
import type { ClubData, Match, PlayerStat, Team } from './models';
import { squadUrl } from './navigation-links';
import { clubPlayers, playerUrl, type ClubPlayer } from './players';
import { awaitingResult, byDate, isFinished, isNext, isUpcoming } from './schedule';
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
  'viernes', 'jueves', 'miercoles', 'martes', 'lunes', 'horario', 'entrenamiento', 'entrenamientos', 'equipacion', 'tarjetas', 'minutos',
  'jugador', 'jugadores', 'plantilla', 'alineacion', 'estadisticas', 'quedo', 'quedaron', 'juega', 'juegan', 'cuando', 'cuantos', 'goles', 'ultimo', 'contra', 'semana', 'jornada', 'victorias', 'derrotas',
  'notificaciones', 'avisos', 'entrenador', 'contrasena', 'camiseta', 'sudadera', 'presidente', 'direccion', 'aplazado', 'suspendido', 'inscribir', 'apuntar', 'cancelar', 'patrocinador'];

/** Palabras corrientes de una pregunta: nunca son el nombre de un jugador. */
const COMUNES = new Set([...VOCABULARIO, ...`ahora luego despues vuelve vuelven primero segundo tercero quiero saber ver tal hizo hicieron jornada viene proxima semanas mio mia contigo cual ganamos perdimos empatamos abre abrir llevame llevar ensename plantilla alineacion titulares once convocatoria convocados encajado encajados encaja tenido ranking datos a al ante con contra cual cuales cuando cuanta cuantas cuanto cuantos de del desde dia dias dime donde e el ella en entre era eres es esa ese eso esta estan
  este esto estos fue fueron gustaria ha habia han has hasta hay hace hacer hacen hizo hola buenas buenos tardes noches gracias favor por porfa para pero podria puede puedo puedes que quien quienes quiero
  quisiera saber se ser si sido son su sus te tengo tiene tienen tu un una unos unas va van ver y ya yo lo la las los le les me mi mis nos o u como cita citas hora horas hoy ayer pasado pasada
  semana finde fin mes temporada liga ano retuerto sport sd club ultimo ultima ultimos ultimas gol goles goleo golazos metido metio mete marcado marco marca marcador lleva llevan llevamos anotado anotados anotar maximo
  mayor mas menos juega juegan jugar jugado jugara jugo jugamos jugador jugadores jugadora ganado gano ganaron perdio perdido perdieron empato empatado quedo quedaron quedado quedar quedamos partido puesto puntos tabla
  tarjeta amarillas rojas amarilla roja titular convocado estadisticas ficha minuto fisio hueco huecos libre libres disponible reservar pedir honor txiki regional senior filial chaval chico chica hijo hija
  todos todas toda todo tan muy bien mal algo alguien siguiente proximos proximas enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre app movil sabes
  perdidos perdida perdidas perdiendo ganando empatando primeros primeras primera segundos segunda terceros tercera ultimos queda quedan falta faltan vamos estamos estais somos sois peques pequenos ninos ninas nino nina jugando fotos foto mejor peor edad anos nacido nacidos acta actas otro otra otros dia haciendo sacado oye buen muchas necesito queria querria podeis madre padre hermano sobrino nieto abuelo abuela esto sirve sobre pasa pasado toca tocan ido acabo acabaron termino fuimos hacemos empieza empiezan empezamos acaba navidad vacaciones verano
  pregunta puedas decir decirme cosas equipos categoria b c veces casa fuera campo rival`.split(/\s+/)]);

/** Corrige una errata si no hay duda; nunca toca una palabra corriente ni un nombre de jugador o rival. */
const corregir = (palabra: string, nombres: Set<string>) => {
  if (palabra.length < 5 || COMUNES.has(palabra) || nombres.has(palabra)) return palabra;
  const margen = palabra.length >= 8 ? 2 : 1;
  let mejor = palabra, minima = margen + 1;
  for (const buena of VOCABULARIO) {
    if (Math.abs(buena.length - palabra.length) > margen) continue;
    const d = distancia(palabra, buena);
    if (d < minima && (d === 1 || palabra[0] === buena[0])) { mejor = buena; minima = d; }
  }
  return mejor;
};

const ABREVIADOS: Record<string, string> = { ene: 'enero', feb: 'febrero', mar: 'marzo', abr: 'abril', may: 'mayo', jun: 'junio', jul: 'julio', ago: 'agosto', sep: 'septiembre', sept: 'septiembre', set: 'septiembre', setiembre: 'septiembre', oct: 'octubre', nov: 'noviembre', dic: 'diciembre' };
/** «dcieimbre», «dic» → «diciembre». Solo se usa detrás de un número de día, así que admite más erratas. */
function mesDe(palabra: string): string | null {
  if (MESES.includes(palabra)) return palabra;
  if (ABREVIADOS[palabra]) return ABREVIADOS[palabra];
  if (palabra.length < 4 || COMUNES.has(palabra)) return null;
  const [mejor] = MESES.map(mes => ({ mes, d: distancia(palabra, mes) })).sort((a, b) => a.d - b.d);
  return mejor.d <= (mejor.mes.length >= 8 ? 4 : mejor.mes.length >= 6 ? 2 : 1) ? mejor.mes : null;
}

const EDADES: Record<string, string> = { 19: 'juvenil', 18: 'juvenil', 17: 'juvenil', 16: 'cadete', 15: 'cadete', 14: 'infantil', 13: 'infantil', 12: 'alevin', 11: 'alevin', 10: 'benjamin', 9: 'benjamin' };
/** Lo más corriente en euskera, pasado a la palabra que usan las reglas. */
const EUSKERA: [RegExp, string][] = [
  [/\bnoiz\b/g, 'cuando'], [/\bnon\b/g, 'donde'], [/\bpartid(ua|uak|uan|u|ak)\b/g, 'partido'], [/\bemaitz(a|ak)\b/g, 'resultados'], [/\bordutegi(a|ak)?\b/g, 'horario'],
  [/\bsailkapen(a|ak)?\b/g, 'clasificacion'], [/\bjoka(tu|tzen|tuko)( (du|dute))?\b/g, 'juega'], [/\bgaur\b/g, 'hoy'], [/\bbihar\b/g, 'manana'], [/\batzo\b/g, 'ayer'],
  [/\blarunbat(a|ean)?\b/g, 'sabado'], [/\bigande(a|an)?\b/g, 'domingo'], [/\basteburu(a|an|honetan)?\b/g, 'finde'], [/\bgol(ak|ik)\b/g, 'goles'], [/\b(nire )?talde(a|ak)\b/g, 'mi equipo'],
  [/\bkadete(a|ak|ek)?\b/g, 'cadete'], [/\bjubenil(a|ak|ek)?\b/g, 'juvenil'], [/\binfantil(a|ak|ek)\b/g, 'infantil'], [/\balebin(a|ak|ek)?\b/g, 'alevin'], [/\bbenjamin(a|ak|ek)\b/g, 'benjamin'],
  [/\bloteri(a|ak)\b/g, 'loteria'], [/\bharreman(a|etan|etarako)?\b/g, 'contacto'], [/\bbazkide(a|ak)?\b/g, 'socio'], [/\beskerrik asko\b/g, 'gracias'], [/\blaguntza\b/g, 'ayuda'],
];
/** Pregunta en minúsculas, sin tildes y con abreviaturas y erratas corregidas. */
export function preparar(pregunta: string, nombres = new Set<string>()): string {
  const base = EUSKERA.reduce((texto, [regla, palabra]) => texto.replace(regla, palabra), normalizar(pregunta))
    .replace(/\b(juvenil|cadete|infantil|alevin|benjamin|20\d{2})([abc])\b/g, '$1 $2')
    .replace(/\bsub ?(\d{1,2})\b/g, (todo, n: string) => EDADES[n] ?? todo)
    .replace(/\b(1|1er|1o|primero) equipo\b/g, 'primer equipo')
    .replace(/\b(q|k|ke|qe)\b/g, 'que').replace(/\b(kuando|cuand|cdo)\b/g, 'cuando').replace(/\bprox\b/g, 'proximo').replace(/\bvs\b/g, 'contra')
    .replace(/\b(\d{1,2}) (?:(?:d|e|de|del|dle|dl|ed) )?([a-z]{3,})\b/g, (todo, dia: string, palabra: string) => {
      const mes = Number(dia) <= 31 && !nombres.has(palabra) ? mesDe(palabra) : null;
      return mes ? `${dia} de ${mes}` : todo;
    });
  return base.split(' ').filter(Boolean).map(palabra => corregir(palabra, nombres)).join(' ');
}

// Fechas ------------------------------------------------------------------------
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const diaSemana = (dia: string) => new Date(`${dia}T12:00:00Z`).getUTCDay();
export interface Rango { desde: string; hasta: string }

/** Fecha del calendario en la temporada en curso (de julio a junio): «5 de diciembre» es siempre el de esta temporada. */
function enTemporada(d: number, mes: number, hoy: string, ano?: number) {
  const [y, m] = hoy.split('-').map(Number);
  const inicio = m >= 7 ? y : y - 1;
  const fecha = new Date(Date.UTC(ano ?? (mes >= 7 ? inicio : inicio + 1), mes - 1, d, 12));
  return mes >= 1 && mes <= 12 && fecha.getUTCDate() === d ? fecha.toISOString().slice(0, 10) : null;
}

/** Día, fin de semana, semana o mes del que habla la pregunta. `pasado`: «el sábado» es el anterior, no el siguiente. */
export function leerFecha(q: string, ahora: number, pasado = false): Rango | null {
  const hoy = diaMadrid(new Date(ahora));
  const uno = (dia: string) => ({ desde: dia, hasta: dia });
  const tramo = q.match(new RegExp(`\\b(\\d{1,2}) (?:y|o|al|a)(?: el)? (\\d{1,2}) de (${MESES.join('|')})\\b`));
  if (tramo) {
    const [desde, hasta] = [tramo[1], tramo[2]].map(d => enTemporada(Number(d), MESES.indexOf(tramo[3]) + 1, hoy));
    if (desde && hasta && desde < hasta) return { desde, hasta };
  }
  const numerica = q.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  const escrita = q.match(new RegExp(`\\b(\\d{1,2}) (?:de )?(${MESES.join('|')})\\b(?: (?:de |del )?(20\\d{2}))?`));
  const soloDia = q.match(/\b(?:el|del|dia) (?:dia |lunes |martes |miercoles |jueves |viernes |sabado |domingo )?(\d{1,2})\b/);
  let dia: string | null = null;
  if (numerica || escrita) {
    const [, d, m, a] = (numerica ?? escrita)!;
    dia = enTemporada(Number(d), numerica ? Number(m) : MESES.indexOf(m) + 1, hoy, a ? Number(a) + (a.length === 2 ? 2000 : 0) : undefined);
    if (!dia) return null;
  } else if (soloDia) {
    // Sin mes: el más cercano en el sentido de la pregunta.
    const [y, m] = hoy.split('-').map(Number);
    const validas = [-2, -1, 0, 1, 2].map(n => {
      const total = y * 12 + m - 1 + n;
      return enTemporada(Number(soloDia[1]), total % 12 + 1, hoy, Math.floor(total / 12));
    }).filter((x): x is string => Boolean(x));
    dia = (pasado ? validas.filter(x => x <= hoy).at(-1) : validas.find(x => x >= hoy)) ?? null;
    if (!dia) return null;
  }
  const finde = /\b(finde|fin de semana|findes)\b/.test(q);
  if (finde) {
    const ref = dia ?? hoy, dow = diaSemana(ref);
    // Con una fecha, el fin de semana más próximo a ella; sin fecha, el que está en curso o el que toque.
    let sabado = dow === 0 ? sumarDias(ref, -1) : dia && (dow === 1 || dow === 2) ? sumarDias(ref, -1 - dow) : sumarDias(ref, 6 - dow);
    if (!dia && ((pasado && dow !== 0 && dow !== 6) || /\b(pasado|ultimo|anterior)\b/.test(q))) sabado = sumarDias(sabado, -7);
    if (!dia && /\b(que viene|proximo|siguiente)\b/.test(q) && (dow === 0 || dow === 6)) sabado = sumarDias(sabado, 7);
    return { desde: sabado, hasta: sumarDias(sabado, 1) };
  }
  if (/\bsemana\b/.test(q)) {
    const ref = dia ?? sumarDias(hoy, /\b(pasada|ultima|anterior)\b/.test(q) ? -7 : /\b(que viene|proxima|siguiente)\b/.test(q) ? 7 : 0);
    const lunes = sumarDias(ref, -((diaSemana(ref) + 6) % 7));
    return { desde: lunes, hasta: sumarDias(lunes, 6) };
  }
  if (dia) return uno(dia);
  if (/\bpasado manana\b/.test(q)) return uno(sumarDias(hoy, 2));
  if (/\bhoy\b/.test(q)) return uno(hoy);
  if (/\b(antes de ayer|anteayer|antier)\b/.test(q)) return uno(sumarDias(hoy, -2));
  if (/\bayer\b/.test(q)) return uno(sumarDias(hoy, -1));
  if (/(?<!(por|de) la )\bmanana\b/.test(q)) return uno(sumarDias(hoy, 1));
  const nombre = DIAS.findIndex(x => new RegExp(`\\b${x}\\b`).test(q));
  if (nombre >= 0) {
    const delta = (nombre - diaSemana(hoy) + 7) % 7;
    const atras = pasado || new RegExp(`\\b${DIAS[nombre]} pasado\\b`).test(q);
    return uno(sumarDias(hoy, atras && delta ? delta - 7 : delta));
  }
  const mes = MESES.findIndex(x => new RegExp(`\\b(en|de|mes de) ${x}\\b`).test(q));
  if (mes < 0) return null;
  const primero = enTemporada(1, mes + 1, hoy)!;
  const [y, m] = primero.split('-').map(Number);
  return { desde: primero, hasta: new Date(Date.UTC(y, m, 0, 12)).toISOString().slice(0, 10) };
}
export const diaLargo = (dia: string) => dateLabel(`${dia}T12:00:00Z`, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '');

// Equipos y jugadores -------------------------------------------------------------
const CATEGORIAS: [string, RegExp][] = [
  ['juvenil', /\bjuvenil(es)?\b/], ['cadete', /\bcadetes?\b/], ['infantil', /\binfantil(es)?\b/],
  ['alevin', /\balevin(es)?\b/], ['benjamin', /\bbenjamin(es)?\b/], ['senior', /\b(senior|aficionados?|regional)\b/],
];

/** Equipos de los que habla la pregunta: uno si se concreta, varios si solo se dice la categoría o el año. */
export function buscarEquipos(q: string, equipos: Team[]): Team[] {
  if (/\bprimer equipo\b/.test(q)) return equipos.filter(t => t.id === 'primer-equipo');
  if (/\bfilial\b/.test(q)) return equipos.filter(t => t.id === 'aficionado-b');
  const categoria = CATEGORIAS.find(([, regla]) => regla.test(q))?.[0];
  if (!categoria && /\b(peques?|pequenos?|pequenines|escolar(es)?)\b/.test(q)) return equipos.filter(t => t.categoryId === 'alevin' || t.categoryId === 'benjamin');
  const ano = q.match(/\b20\d{2}\b/)?.[0];
  const conAno = ano ? equipos.filter(t => t.name.includes(ano)) : [];
  const especial = /\btxiki\b/.test(q) ? 'Txiki' : /\bhonor\b/.test(q) ? 'Honor' : null;
  if (!categoria && !conAno.length && !especial) return [];
  let lista = conAno.length ? conAno : equipos;
  if (categoria) lista = lista.filter(t => t.categoryId === categoria);
  if (especial) lista = lista.filter(t => t.name.includes(especial));
  // La letra solo cuenta pegada a la categoría o al año: «a qué hora juega el cadete» no es el cadete A.
  const letra = q.match(/\b(?:juvenil|cadete|infantil|alevin|benjamin|aficionado|regional|senior|20\d{2}) ([bc]\b|a\b(?! (?:que|las|la|los|quien|donde|cuando)))/)?.[1];
  if (letra) lista = lista.filter(t => t.name.endsWith(` ${letra.toUpperCase()}`) || (letra === 'a' && t.id === 'primer-equipo'));
  return lista;
}

/** Cuántas palabras de la pregunta no son corrientes: con dos o más suele ser un nombre y apellido. */
const desconocidas = (palabras: string[]) => palabras.filter(p => p.length >= 5 && !COMUNES.has(p)).length;

/** Jugadores cuyo nombre coincide con más palabras de la pregunta. `sueltas`: palabras que no se reconocen. */
export function buscarJugadores(palabras: string[], jugadores: ClubPlayer[], deJugador = true) {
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
  // «Mejor» no es Menor ni «vamos» es Ramos: con erratas, solo si se pregunta por alguien o ya coincide otra palabra.
  if (!deJugador && !exactos.max && palabras.length > sueltas.length) return { encontrados: [], sueltas };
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
const dias = (r: Rango) => Math.round((Date.parse(r.hasta) - Date.parse(r.desde)) / 86_400_000) + 1;
/** «el sábado 5 de diciembre», «el fin de semana del 5 de diciembre», «la semana del 30 de noviembre», «en diciembre». */
function rangoTexto(r: Rango) {
  const corto = dateLabel(`${r.desde}T12:00:00Z`, { day: 'numeric', month: 'long' });
  const n = dias(r);
  return n === 1 ? `el ${diaLargo(r.desde)}` : n === 2 && diaSemana(r.desde) === 6 ? `el fin de semana del ${corto}` : n === 7 ? `la semana del ${corto}` : n < 28 ? `del ${corto} al ${dateLabel(`${r.hasta}T12:00:00Z`, { day: 'numeric', month: 'long' })}` : `en ${dateLabel(`${r.desde}T12:00:00Z`, { month: 'long' })}`;
}
const MAX = 20;

/** «de Cadete A», «de los alevines», «del club». */
function deQuien(datos: Datos, equipos: Team[]) {
  if (!equipos.length) return 'del club';
  if (equipos.length === 1) return `de ${equipos[0].name}`;
  const categorias = [...new Set(equipos.map(t => t.categoryId))].map(id => datos.categories.find(c => c.id === id)?.name.toLowerCase());
  return `de los ${categorias.join(' y ')}`;
}

/**
 * No hay partidos en la fecha preguntada: se buscan los de esos mismos días (tres antes y tres después),
 * que es lo que casi siempre se quería saber («el 5 de diciembre» y se jugó el domingo 6).
 */
function mismaSemana(datos: Datos, equipos: Team[], partidos: Match[], rango: Rango, ahora: number): Respuesta | null {
  const cerca = { desde: sumarDias(rango.desde, -3), hasta: sumarDias(rango.hasta, 3) };
  const lista = partidos.filter(m => m.status !== 'postponed' && enRango(m, cerca)).sort(byDate);
  if (!lista.length || dias(rango) > 7) return null;
  const hoy = diaMadrid(new Date(ahora)), futuro = rango.hasta >= hoy;
  const no = equipos.length === 1 ? `${equipos[0].name} no ${futuro ? 'juega' : 'jugó'} ${rangoTexto(rango)}` : `No ${futuro ? 'hay' : 'hubo'} partidos ${deQuien(datos, equipos)} ${rangoTexto(rango)}`;
  if (equipos.length === 1 && lista.length === 1) {
    const m = lista[0], jugado = !isUpcoming(m, ahora);
    return {
      texto: `${no}${dias(rango) === 1 ? `, sino el` : `. Su partido más cercano ${jugado ? 'fue' : 'es'} el`} ${m.score ? fechaLarga(m.date!) : cuando(m)}${m.score ? `: ${marcador(m)}. ${balance(m)}.` : `, ${encuentro(m)}${campo(m)}.${jugado ? ' La federación aún no ha publicado el resultado.' : ''}`}`,
      enlaces: [verPartido(m), verEquipo(equipos[0])], contexto: { partido: m.id }, ...(m.score ? { sugerencias: QUIEN_MARCO } : {}),
    };
  }
  return { texto: `${no}, pero sí en días cercanos:`, lineas: lista.slice(0, MAX).map(m => linea(datos, m, ahora)), enlaces: equipos.length === 1 ? [verEquipo(equipos[0])] : [{ label: 'Ver todos los partidos', href: '/partidos' }] };
}
const QUIEN_MARCO = [{ label: '¿Quién marcó?', pregunta: '¿Quién marcó en ese partido?' }];
/** Un partido en una lista: equipo y día, y el marcador o la hora. */
const linea = (datos: Datos, m: Match, ahora: number) => ({
  titulo: `${nombreDe(datos, m.teamId)} · ${m.date ? fechaLarga(m.date) : 'sin fecha'}`,
  detalle: m.score ? `${marcador(m)} · ${balance(m)}` : `${encuentro(m)}${m.date && !m.timeTbd ? ` a las ${dateLabel(m.date, { hour: '2-digit', minute: '2-digit' })}` : ''}${campo(m)}${m.timeTbd && !awaitingResult(m, ahora) ? ' · hora por confirmar' : ''}${awaitingResult(m, ahora) ? ' · resultado sin publicar' : ''}`,
  href: urlPartido(m),
});

/** Partidos contra un rival concreto: «contra el Lekeitio». */
function contraRival(q: string, partidos: Match[]) {
  const nombre = q.match(/\b(?:contra|ante|frente a)\b (?!quien|que |cual)(?:el |la |al )?(.+)$/)?.[1];
  const palabras = nombre?.split(' ').filter(p => p.length >= 4 && !COMUNES.has(p)) ?? [];
  if (!palabras.length) return null;
  const nombreRival = palabras.join(' ');
  return { nombreRival, partidos: partidos.filter(m => { const rival = normalizar(rivalDe(m)).split(' '); return palabras.every(p => rival.some(r => r === p || parecida(r, p))); }) };
}

function proximos(datos: Datos, equipos: Team[], partidos: Match[], rango: Rango | null, ahora: number): Respuesta {
  const futuros = partidos.filter(m => isNext(m, ahora)).sort(byDate);
  if (rango) {
    const lista = partidos.filter(m => m.status !== 'postponed' && enRango(m, rango)).sort(byDate);
    const quien = deQuien(datos, equipos);
    if (!lista.length) {
      const semana = mismaSemana(datos, equipos, partidos, rango, ahora);
      if (semana) return semana;
      const siguiente = futuros[0];
      return { texto: `No hay partidos publicados ${quien} ${rangoTexto(rango)}.${siguiente ? ` El siguiente es el ${cuando(siguiente)}: ${nombreDe(datos, siguiente.teamId)}, ${encuentro(siguiente)}.` : ''}`, enlaces: siguiente ? [verPartido(siguiente)] : [{ label: 'Ver el calendario', href: '/partidos' }] };
    }
    if (lista.length === 1 && equipos.length === 1) return { texto: `${equipos[0].name} juega el ${cuando(lista[0])}, ${encuentro(lista[0])}${campo(lista[0])}.`, enlaces: [verPartido(lista[0]), verEquipo(equipos[0])], contexto: { partido: lista[0].id } };
    return {
      texto: `${plural(lista.length, 'partido', 'partidos')} ${rangoTexto(rango)}:`,
      lineas: lista.slice(0, MAX).map(m => linea(datos, m, ahora)),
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
    texto: equipos.length ? 'Estos son sus próximos partidos:' : 'Estos son los próximos partidos del club:',
    lineas: lista.map(({ t, m }) => ({ titulo: t?.name ?? 'Retuerto', detalle: m ? `${encuentro(m)} · ${cuando(m)}${campo(m)}` : 'Sin partidos con fecha', href: m ? urlPartido(m) : undefined })),
    enlaces: [{ label: 'Ver todos los partidos', href: '/partidos' }], ...(equipos.length ? {} : { sugerencias: MI_EQUIPO }),
  };
}

function resultados(datos: Datos, equipos: Team[], partidos: Match[], rango: Rango | null, ahora: number): Respuesta {
  const jugados = partidos.filter(isFinished).sort((a, b) => byDate(b, a));
  const enlaces = [{ label: 'Ver todos los resultados', href: '/partidos' }];
  if (rango) {
    const lista = partidos.filter(m => enRango(m, rango) && (m.score || awaitingResult(m, ahora))).sort(byDate);
    if (!lista.length) {
      const semana = mismaSemana(datos, equipos, partidos, rango, ahora);
      if (semana) return semana;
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
      return { texto: `No hubo partidos ${deQuien(datos, equipos)} ${rangoTexto(rango)}.${ultimo ? ` El último resultado es ${marcador(ultimo)} (${nombreDe(datos, ultimo.teamId)}${ultimo.date ? `, ${fechaLarga(ultimo.date)}` : ''}).` : ''}`, enlaces };
    }
    if (lista.length === 1 && lista[0].score) {
      const m = lista[0];
      return { texto: `${nombreDe(datos, m.teamId)}, ${fechaLarga(m.date!)}: ${marcador(m)}. ${balance(m)}.`, enlaces: [verPartido(m)], sugerencias: QUIEN_MARCO, contexto: { partido: m.id } };
    }
    const texto = rangoTexto(rango);
    return { texto: `${texto[0].toUpperCase()}${texto.slice(1)}:`, lineas: lista.slice(0, MAX).map(m => linea(datos, m, ahora)), enlaces };
  }
  if (equipos.length === 1) {
    const m = jugados[0], equipo = equipos[0];
    if (!m) return { texto: `Todavía no hay resultados de ${equipo.name}.`, enlaces: [verEquipo(equipo)] };
    const pendiente = partidos.filter(x => awaitingResult(x, ahora) && byDate(x, m) > 0).sort(byDate).at(-1);
    return {
      texto: `Último resultado de ${equipo.name}: ${marcador(m)}. ${balance(m)}, ${m.date ? fechaLarga(m.date) : `jornada ${m.round}`}.${pendiente ? ` Después tenía otro partido (${encuentro(pendiente)}), pero la federación aún no ha publicado el resultado.` : ''}`,
      enlaces: [verPartido(m), verEquipo(equipo)],
      sugerencias: QUIEN_MARCO, contexto: { partido: m.id },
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

/** Temas con datos. El orden decide si encajan varios. */
const TEMAS: [Tema, RegExp][] = [
  ['instalar', /\b(instal\w*|descarg\w*|bajar\w*|(pon(er|go|erlo|erla)|ten(er|erlo|erla)|guard\w*|met(er|erlo)) .*(movil|telefono|iphone|android|pantalla)|pantalla de inicio|app|aplicacion|play store|app store)\b/],
  ['fisio', /\b(fisio\w*|(pedir|coger|reservar) (hora|cita|una hora|una cita))\b/],
  ['clasificacion', /\bcuant[oa]s (partidos |veces )?(ha |han |lleva )?(gan|perd|empat)|\bcuant[oa]s (victorias|derrotas|empates)|\b(va(n|mos)?|somos|estamos) (de |los )?(primer|segund|tercer|ultim)[oa]s?\b|\bencaj\w*|\b(clasificacion|puestos?|posicion|tabla|puntos|lider|a cuant[oa]s (puntos )?(estamos|esta|estan)|como (van?|vamos)|ascen[sd]\w*|descen[sd]\w*)\b/],
  ['goles', /\b(gol|goles|mejor(es)? jugador(es)?|golead\w*|goleo|pichichi|marcado|metido|metio|mete|anotado|marco)\b/],
  ['jugador', /\b(minutos|tarjetas?|amarillas?|rojas?|estadisticas|ficha|titular|partidos (ha jugado|lleva))\b/],
  ['resultado', /\b(resultados?|hizo|hicieron|ganamos|perdimos|empatamos|victorias?|derrotas?|qued(o|aron|ado|amos)|gan(o|aron|ado|amos)|perd(io|ieron|ido|imos)|empat\w*|marcador|ultimos? partidos?|jugo|jugaron|que tal|como (le |les |nos )?(ha |han |hemos )?(ido|fue|fueron|acab\w+|termin\w+)|cuanto (van?|quedaron|quedo|acab\w+)|paso|goleada|paliza)\b/],
  ['proximo', /\b(jornada|proxim[oa]s?|siguientes?|jueg(a|an|o)|jugamos|jugar(a|an)?|partidos?|a que hora|cuando|donde|hoy|manana|finde|fin de semana)\b/],
];

/** Sin respuesta: se ofrece lo más parecido y, si falla dos veces seguidas, una persona. */
function noEntendido(q: string, contexto: Contexto): Respuesta {
  const cerca = parecidas(q);
  const fallos = (contexto.fallos ?? 0) + 1;
  if (fallos >= 2) return {
    texto: 'Esto no sé contestarlo, y prefiero no marearte. En el club te lo resuelven: de lunes a viernes, de 18:00 a 20:00.',
    enlaces: CONTACTO, sugerencias: cerca.length ? cerca : PREGUNTAS_INICIALES, contexto: { ...contexto, fallos },
  };
  return cerca.length
    ? { texto: 'No estoy seguro de haberte entendido. ¿Es algo de esto?', sugerencias: cerca, contexto: { ...contexto, fallos } }
    : { texto: 'Eso no lo sé. Puedo decirte partidos, resultados, clasificación, goles de un jugador, huecos del fisio y cómo hacer gestiones del club.', sugerencias: PREGUNTAS_INICIALES, contexto: { ...contexto, fallos } };
}

/** Categoría que corresponde a un año de nacimiento en la temporada que empezó en `inicio`. */
function categoriaDeAno(nacido: number, inicio: number) {
  const edad = inicio - nacido;
  return edad >= 8 && edad <= 9 ? 'benjamin' : edad >= 10 && edad <= 11 ? 'alevin' : edad >= 12 && edad <= 13 ? 'infantil' : edad >= 14 && edad <= 15 ? 'cadete' : edad >= 16 && edad <= 18 ? 'juvenil' : null;
}

/** «¿Cuál es tu equipo?»: botones por categoría que repiten la misma pregunta. */
function elegirCategoria(datos: Datos, tema: Tema, rango: Rango | null, texto: string): Respuesta {
  const dia = rango ? ` ${rangoTexto(rango)}` : '';
  const pregunta = (n: string) => tema === 'resultado' ? `¿Cómo quedaron los ${n}${dia}?` : tema === 'clasificacion' ? `Clasificación de los ${n}` : tema === 'goles' ? `Goleadores de los ${n}` : `¿Cuándo juegan los ${n}${dia}?`;
  return {
    texto,
    sugerencias: datos.categories.filter(c => datos.teams.some(t => t.categoryId === c.id)).map(c => ({ label: c.name, pregunta: pregunta(c.name.toLowerCase()) })),
  };
}
const elegirEquipo = (equipos: Team[], texto: string, pregunta: (t: Team) => string): Respuesta => ({ texto, sugerencias: equipos.map(t => ({ label: t.name, pregunta: pregunta(t) })) });
const MI_EQUIPO = [{ label: 'Ver solo mi equipo', pregunta: '¿Cuándo juega mi equipo?' }];

export function responder(pregunta: string, datosClub: Datos, opciones: Opciones = {}): Respuesta {
  const r = contestar(pregunta, datosClub, opciones);
  // Al entender una pregunta se olvida que la anterior falló.
  return r.contexto?.fallos && r.contexto.fallos === opciones.contexto?.fallos ? { ...r, contexto: { ...r.contexto, fallos: undefined } } : r;
}

function contestar(pregunta: string, datosClub: Datos, { ahora = Date.now(), contexto = {}, favorito, jugador }: Opciones = {}): Respuesta {
  const datos: Datos = { ...datosClub, teams: [...datosClub.teams].sort(compareTeams(datosClub.categories)) };
  const jugadores = clubPlayers(datos);
  const nombres = new Set([...jugadores.map(p => p.name), ...datos.matches.map(rivalDe)].flatMap(n => normalizar(n).split(' ')));
  let q = preparar(pregunta, nombres);
  const palabras = q.split(' ').filter(Boolean);
  if (!q) return noEntendido(q, contexto);
  if (/^((muchas )?gracias|genial|perfecto|vale|ok|agur)\b/.test(q) && palabras.length <= 4) return { texto: '¡A ti! Aúpa Retuerto.', contexto };
  if (/^(adios|agur|hasta (luego|manana|pronto)|chao)\b/.test(q) && palabras.length <= 4) return { texto: '¡Hasta pronto! Aúpa Retuerto.', contexto };
  if (/\b(feliz (ano|navidad|dia)|felices fiestas|urte berri on|zorionak)\b/.test(q)) return { texto: '¡Igualmente! Aúpa Retuerto.', contexto };
  if (/^(hola|buenas|buenos dias|kaixo|aupa|egun on|que sabes hacer|que puedes hacer|ayuda|hi|hello|(que|como) (te )?puedo preguntar(te)?|(para )?que (sirve|sirves|es)( esto)?|como (funciona|funcionas)( esto)?)( (buenas|tardes|noches|dias))*$/.test(q)) return { texto: '¡Aúpa! Pregúntame por un equipo, un jugador, el fisio o la app.', sugerencias: PREGUNTAS_INICIALES };

  // Con nombre y apellido se habla de un jugador, aunque el apellido sea una palabra corriente («Aritz Plaza»).
  const conNombre = Boolean(jugador) || jugadores.some(p => new Set(normalizar(p.name).split(' ').filter(x => x.length >= 3 && palabras.includes(x))).size >= 2);
  if (!conNombre) { const fija = FIJAS.find(({ regla }) => regla.test(q)); if (fija) return fija.respuesta(q); }
  const gente = jugadores.length;
  if (/\bcuant[oa]s (equipos|jugadores)\b.*\b(hay|tiene|teneis|tenemos|club|retuerto|son)\b/.test(q) && !buscarEquipos(q, datos.teams).length) return {
    texto: `Esta temporada hay ${plural(datos.teams.length, 'equipo', 'equipos')} con calendario en la web y ${plural(gente, 'jugador', 'jugadores')} en las actas publicadas.`, enlaces: [{ label: 'Ver equipos', href: '/equipos' }],
  };

  // «Tiene 12 años», «nació en 2012»: la categoría que le toca por edad.
  const hoyDia = diaMadrid(new Date(ahora)), [anoHoy, mesHoy] = hoyDia.split('-').map(Number), inicioTemporada = mesHoy >= 7 ? anoHoy : anoHoy - 1;
  const edad = Number(q.match(/\b(\d{1,2}) anos\b/)?.[1]), nacido = Number(q.match(/\b(?:del?|en|nacid[oa]s?|nacio|los) (?:el |ano )*(20[01]\d)\b/)?.[1]);
  const porEdad = CATEGORIAS.some(([, regla]) => regla.test(q)) || (nacido && datos.teams.some(t => t.name.includes(String(nacido)))) ? null
    : edad ? categoriaDeAno(mesHoy >= 7 ? anoHoy - edad : anoHoy - edad - 1, inicioTemporada) : nacido ? categoriaDeAno(nacido, inicioTemporada) : null;
  if (porEdad) {
    const suyos = datos.teams.filter(t => t.categoryId === porEdad), nombre = datos.categories.find(c => c.id === porEdad)?.name.toLowerCase() ?? porEdad;
    return elegirEquipo(suyos, `Por edad le toca jugar con los ${nombre}. ¿Cuál es su equipo?`, t => `¿Cuándo juega el ${t.name}?`);
  }

  // «El B», «el Retuerto C»: falta la categoría. Si se venía hablando de una, es esa.
  const suelta = !CATEGORIAS.some(([, regla]) => regla.test(q)) && !/\b20\d{2}\b/.test(q) ? q.match(/\b(?:(?:el|del|al|equipo|retuerto) ([bc])|(?:el|del|equipo|retuerto) (a)$)\b/)?.slice(1).find(Boolean) : undefined;
  if (suelta) {
    const letra = suelta.toUpperCase(), con = datos.teams.filter(t => t.name.endsWith(` ${letra}`));
    const mismos = con.filter(t => t.categoryId === datos.teams.find(x => x.id === contexto.equipo)?.categoryId);
    const frase = (t: Team) => q.replace(new RegExp(`\\b(?:equipo |retuerto )?${suelta}\\b`), t.name);
    const unico = mismos.length === 1 ? mismos[0] : con.length === 1 ? con[0] : undefined;
    if (unico) q = preparar(frase(unico), nombres);
    else if (con.length) return { ...elegirEquipo(mismos.length ? mismos : con, `¿Qué equipo ${letra}?`, frase), contexto };
  }

  const equipos = buscarEquipos(q, datos.teams);
  // «Infantil A» no existe: se dice y se ofrecen los que hay, con la misma pregunta.
  const dicho = q.match(/\b(?:juvenil|cadete|infantil|alevin|benjamin|aficionado|senior|regional)(?:es|s)?\b(?: (?:de )?20\d{2})?(?: (?:honor|txiki|[bc]|a(?! (?:que|las|la|los|quien|donde|cuando)))\b)?/)?.[0];
  if (!equipos.length && dicho) {
    const categoria = CATEGORIAS.find(([, regla]) => regla.test(dicho))?.[0];
    const hay = datos.teams.filter(t => t.categoryId === categoria);
    if (hay.length) return {
      texto: `Esta temporada no hay ningún equipo «${dicho.replace(/^./, c => c.toUpperCase()).replace(/ ([abc])$/, (_, l: string) => ` ${l.toUpperCase()}`)}». ¿Cuál de estos es?`,
      sugerencias: hay.map(t => ({ label: t.name, pregunta: q.replace(dicho, t.name) })),
    };
  }
  // «¿Cómo se va a Maiona?»: un campo de los que salen en el calendario.
  if (!equipos.length && /\b(donde|como)\b/.test(q)) {
    const campos = [...new Set(datos.matches.map(m => m.venue))].filter(v => v && v !== 'Por confirmar' && !/ibarreta/i.test(v));
    const visto = campos.find(v => normalizar(v).split(' ').some(p => p.length >= 5 && !COMUNES.has(p) && palabras.includes(p)));
    if (visto) return { texto: `${visto.replace(/\.$/, '')} es uno de los campos donde juegan nuestros equipos. Te lo busco en el mapa; comprueba que es el que sale en la ficha del partido.`, enlaces: [{ label: 'Buscar en el mapa', href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Campo de fútbol ${visto} Bizkaia`)}` }, { label: 'Ver partidos', href: '/partidos' }] };
  }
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
  if (!conNombre && temaClaro !== 'goles' && temaClaro !== 'jugador' && (!equipos.length || /\b(entren\w*|cuotas?|inscrib\w*|inscripcion\w*|apuntar\w*)\b/.test(q))) {
    const partidosAhi = /\b(partidos?|jueg\w*|quien)\b/.test(q) && /\bibarreta\b/.test(q);
    const faq = partidosAhi ? undefined : FAQ.find(({ regla }) => regla.test(q));
    if (faq) return faq.respuesta(q);
  }

  const alineacion = /\b(actas?|alineacion|titulares|once|convocad\w*|convocatoria)\b/.test(q);
  const pasado = temaClaro === 'resultado' || temaClaro === 'goles' || alineacion || (!temaClaro && (contexto.tema === 'resultado' || contexto.tema === 'goles'));
  const rango = leerFecha(q, ahora, pasado);
  const rival = contraRival(q, datos.matches);
  const { encontrados: porNombre, sueltas } = rival ? { encontrados: [], sueltas: [] } : buscarJugadores(palabras, jugadores, temaClaro === 'goles' || temaClaro === 'jugador' || desconocidas(palabras) >= 2);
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
  const hoy = diaMadrid(new Date(ahora));
  let tema = temaClaro ?? (equipos.length ? seguido : rival ? 'proximo' : rango ? (contexto.tema === 'goles' || contexto.tema === 'resultado' ? contexto.tema : 'proximo') : undefined);
  // La fecha manda: «partido del 5 de diciembre» ya jugado es un resultado, y uno que está por jugar, un próximo partido.
  if (rango && tema === 'proximo' && rango.hasta < hoy) tema = 'resultado';
  if (rango && tema === 'resultado' && rango.desde > hoy) tema = 'proximo';
  if (!tema && alineacion) tema = 'resultado';
  if (!tema) return noEntendido(q, contexto);

  // Sin equipo en la pregunta: el último del que se habló o, si no hay, el favorito.
  const deTodos = /\b(todos|todas|equipos|partidos|resultados|club|goleadores|maximo)\b/.test(q) || (/\bquien\b/.test(q) && tema !== 'proximo') || /\bque (juegan|jugaron)\b/.test(q);
  const hablado = datos.teams.find(t => t.id === contexto.equipo) ?? datos.teams.find(t => t.id === favorito);
  const previo = deTodos || !hablado || (rival && !rival.partidos.some(m => m.teamId === hablado.id)) ? undefined : hablado;
  const elegidos = equipos.length ? equipos : previo ? [previo] : [];
  const nuevo: Contexto = { tema, ...(elegidos.length === 1 ? { equipo: elegidos[0].id } : {}) };
  const ids = new Set(elegidos.map(t => t.id));
  let partidos = ids.size ? datos.matches.filter(m => ids.has(m.teamId)) : datos.matches;

  const suyo = /\bmi (equipo|hij[oa]s?|niet[oa]s?|sobrin[oa]s?|herman[oa]s?|nin[oa]s?|chic[oa])\b/.test(q);
  if (suyo && !equipos.length && (tema === 'goles' || tema === 'jugador') && !/\bequipo\b/.test(q)) return { texto: 'Dime su nombre y un apellido y te digo sus partidos, goles y minutos.', enlaces: [{ label: 'Buscar jugadores', href: '/estadisticas?vista=jugadores' }], contexto: { tema } };
  if (suyo && !elegidos.length) return { ...elegirCategoria(datos, tema, rango, '¿En qué categoría juega?'), contexto: nuevo };
  if (/\b(aplaz\w*|suspend\w*|cancelad\w*)\b/.test(q)) {
    const aplazados = partidos.filter(m => m.status === 'postponed' && (!rango || enRango(m, rango))).sort(byDate);
    const de = elegidos.length ? ` ${deQuien(datos, elegidos)}` : '';
    return aplazados.length
      ? { texto: `Partidos aplazados${de}:`, lineas: aplazados.slice(0, MAX).map(m => ({ titulo: nombreDe(datos, m.teamId), detalle: `${encuentro(m)} · jornada ${m.round}`, href: urlPartido(m) })), contexto: nuevo }
      : { texto: `No consta ningún partido aplazado${de}. Si es para hoy o mañana, confírmalo con tu entrenador o con el club: la federación puede tardar en publicarlo.`, enlaces: [{ label: 'Ver partidos', href: '/partidos' }, ...CONTACTO.slice(0, 2)], contexto: nuevo };
  }

  if (/\b(en casa|en ibarreta)\b/.test(q)) partidos = partidos.filter(m => m.clubSide === 'home' && (!/ibarreta/.test(q) || /ibarreta/i.test(m.venue)));
  else if (/\b(fuera|de visitante)\b/.test(q)) partidos = partidos.filter(m => m.clubSide === 'away');
  const jornada = Number(q.match(/\bjornada (\d{1,2})\b/)?.[1] ?? q.match(/\b(\d{1,2})(?: a)? jornada\b/)?.[1]);
  if (jornada && elegidos.length) {
    const lista = partidos.filter(m => m.round === jornada);
    if (!lista.length) return { texto: `No encuentro la jornada ${jornada} de ${elegidos.map(t => t.name).join(', ')}.`, enlaces: elegidos.slice(0, 3).map(verEquipo), contexto: nuevo };
    return { texto: `Jornada ${jornada}:`, lineas: lista.map(m => linea(datos, m, ahora)), contexto: { ...nuevo, ...(lista.length === 1 ? { partido: lista[0].id } : {}) } };
  }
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
  if ((tema === 'goles' || alineacion) && !/\b(maxim\w*|mejor(es)?|mas|temporada|goleador\w*|pichichi|lleva\w*|total|club)\b/.test(q)) {
    const dePartido = /\b(ese|este|el|ultimo) (ultimo )?partido\b/.test(q);
    const jugados = partidos.filter(m => m.score && (!rango || enRango(m, rango))).sort((a, b) => byDate(b, a));
    const mostrado = !equipos.length && !rango && !rival && !/\bultimo\b/.test(q) ? datos.matches.find(m => m.id === contexto.partido) : undefined;
    const m = mostrado ? mostrado : elegidos.length === 1 && (rango || rival || dePartido || alineacion) ? jugados[0] : undefined;
    if (m) { const r = delPartido(datos, m, alineacion ? 'alineacion' : 'goles'); return { ...r, contexto: { tema, equipo: m.teamId, ...r.contexto } }; }
    const elDe = (t: Team) => alineacion ? `Alineación del ${t.name}` : `¿Quién marcó en el último partido del ${t.name}?`;
    if (!rango && !rival && elegidos.length > 1 && (dePartido || alineacion)) return { ...elegirEquipo(elegidos, '¿De qué equipo?', elDe), contexto: nuevo };
    if (!elegidos.length && !rango && !rival && alineacion) return { texto: 'Dime de qué equipo es el partido, por ejemplo «acta del cadete A». Las actas están en la ficha de cada partido jugado.', enlaces: [{ label: 'Ver partidos jugados', href: '/partidos' }], contexto: nuevo };
    if (rango && elegidos.length !== 1) return { ...resultados(datos, elegidos, partidos, rango, ahora), contexto: nuevo };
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
