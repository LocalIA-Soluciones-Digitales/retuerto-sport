import type { Sugerencia } from './asistente-tipos';

/**
 * Preguntas que el asistente sabe contestar, con las palabras por las que se llega a ellas.
 * Sirven para dos cosas: proponer mientras se escribe (navegador) y ofrecer «¿es algo de esto?»
 * cuando no se reconoce la pregunta (servidor).
 */
export const AYUDA: { label: string; claves: string }[] = [
  { label: '¿Qué partidos hay este fin de semana?', claves: 'finde sabado domingo jornada juegan calendario hoy manana futbol' },
  { label: '¿Cómo quedaron el fin de semana pasado?', claves: 'resultados resultado finde ganaron ganado perdieron marcador' },
  { label: '¿Cuándo juega mi equipo?', claves: 'hijo hija hora partido proximo nino nina horario donde' },
  { label: '¿Cómo van los equipos en la clasificación?', claves: 'tabla puntos puesto posicion lider liga' },
  { label: '¿Quién es el máximo goleador?', claves: 'goles pichichi marcado mete mas' },
  { label: '¿Cómo instalo la app?', claves: 'aplicacion movil descargar bajar iphone android icono telefono pantalla' },
  { label: '¿Cómo activo los avisos?', claves: 'notificaciones notificacion alertas avisar movil horarios llegan' },
  { label: '¿Qué huecos tiene el fisio?', claves: 'cita hora fisioterapeuta lesion dolor duele rodilla tobillo libre dano daño pedir' },
  { label: '¿Cómo cambio o cancelo una cita del fisio?', claves: 'anular cancelar cambiar cita fisio mover' },
  { label: 'No puedo entrar en Mi club', claves: 'contrasena clave acceso cuenta email correo olvidado registrar usuario sesion' },
  { label: '¿Cómo apunto a mi hijo o hija al club?', claves: 'inscripcion inscribir apuntar edad anos jugar plazas entrar femenino chica nina escuelita' },
  { label: '¿Dónde veo mis pagos y cuotas?', claves: 'pagar recibo recibos cuota precio cuesta vale dinero mes' },
  { label: '¿Cómo pido la equipación?', claves: 'ropa camiseta sudadera chandal tienda talla pedido comprar medias pantalon' },
  { label: '¿Cómo reservo lotería?', claves: 'decimo participaciones navidad' },
  { label: '¿Cómo me hago socio?', claves: 'carnet socia abonado' },
  { label: '¿Hay campus o torneos?', claves: 'actividades evento eventos verano' },
  { label: '¿A qué hora son los entrenamientos?', claves: 'entrenos entrenar entreno horario horarios' },
  { label: '¿Quién entrena a los equipos?', claves: 'entrenador entrenadora entrenadores mister coordinador' },
  { label: '¿Dónde está el campo?', claves: 'ibarreta direccion llegar mapa ubicacion aparcar parking sitio' },
  { label: '¿Cómo contacto con el club?', claves: 'telefono llamar correo email hablar persona oficina whatsapp escribir' },
  { label: '¿Se ha aplazado algún partido?', claves: 'suspendido aplazado cancelado lluvia llover' },
  { label: '¿Dónde hay fotos de los partidos?', claves: 'instagram facebook redes video videos foto' },
  { label: 'Quiero patrocinar al club', claves: 'patrocinador patrocinio sponsor publicidad empresa anunciar' },
  { label: '¿Quién es el presidente?', claves: 'directiva junta vicepresidente' },
];

const limpiar = (texto: string) => texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const VACIAS = new Set('a al como con cual cuando cuanto cuantos de del donde e el en es esta este ha han hay la las le les lo los me mi mis no o para por puedo que quien quiero quisiera saber se ser si son su sus te tiene tengo un una y ya hola buenas favor'.split(' '));
const utiles = (texto: string) => limpiar(texto).split(' ').filter(p => p.length > 1 && !VACIAS.has(p));

/** Preguntas de la lista que comparten palabras con lo escrito, de más a menos parecidas. */
export function parecidas(texto: string, max = 3): Sugerencia[] {
  const palabras = utiles(texto).filter(p => p.length >= 4);
  // Misma raíz: «notificación» y «notificaciones», «cancelé» y «cancelar».
  const igual = (a: string, b: string) => a === b || (a.length >= 5 && b.length >= 5 && a.slice(0, Math.max(5, Math.min(a.length, b.length) - 2)) === b.slice(0, Math.max(5, Math.min(a.length, b.length) - 2)));
  return AYUDA.map(({ label, claves }) => {
    const suyas = `${limpiar(label)} ${claves}`.split(' ');
    return { label, nota: palabras.filter(p => suyas.some(s => igual(p, s))).length };
  }).filter(x => x.nota).sort((a, b) => b.nota - a.nota).slice(0, max).map(({ label }) => ({ label, pregunta: label }));
}

/** Preguntas completas que encajan con lo que se está escribiendo: «cad» → «¿Cuándo juega el Cadete A?». */
export function completar(texto: string, equipos: string[], max = 4): Sugerencia[] {
  const palabras = utiles(texto);
  if (limpiar(texto).length < 3 || !palabras.length) return [];
  // «cadete b»: la letra suelta del final elige el equipo.
  const letra = limpiar(texto).match(/ ([abc])$/)?.[1];
  const conLetra = letra && equipos.map(limpiar).find(e => e.endsWith(` ${letra}`) && palabras.every(p => e.includes(p)));
  const candidatas = [
    ...equipos.flatMap(e => [
      { label: `¿Cuándo juega el ${e}?`, claves: 'partido proximo hora horario donde juegan' },
      { label: `¿Cómo quedó el ${e}?`, claves: 'resultado resultados ganado gano perdido ultimo partido' },
      { label: `¿Cómo va el ${e} en la clasificación?`, claves: 'tabla puntos puesto' },
    ]),
    ...AYUDA,
  ];
  const notas = candidatas.map(({ label, claves }, orden) => {
    const propias = limpiar(label).split(' '), otras = claves.split(' ');
    let nota = 0;
    for (const p of palabras) {
      if (propias.some(x => x.startsWith(p))) nota += 2;
      else if (otras.some(x => x.startsWith(p))) nota += 1;
      else return { label, nota: 0, orden };
    }
    if (conLetra && !limpiar(label).includes(` ${conLetra}`)) return { label, nota: 0, orden };
    return { label, nota, orden };
  }).filter(x => x.nota && limpiar(x.label) !== limpiar(texto)).sort((a, b) => b.nota - a.nota || a.orden - b.orden);
  return notas.slice(0, max).map(({ label }) => ({ label, pregunta: label }));
}
