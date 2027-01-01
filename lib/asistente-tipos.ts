// Lo que comparten el motor del asistente (servidor) y su ventana (navegador).

export type Tema = 'instalar' | 'fisio' | 'goles' | 'jugador' | 'clasificacion' | 'resultado' | 'proximo';

/** Lo último de lo que se habló, para entender «¿y el resultado?» o «¿y el cadete B?». */
export interface Contexto { tema?: Tema; equipo?: string; jugador?: string; partido?: string; /** Preguntas seguidas sin entender. */ fallos?: number }
export interface Enlace { label: string; href: string }
export interface Sugerencia { label: string; pregunta: string; jugador?: string }
export interface Respuesta {
  texto: string;
  lineas?: { titulo: string; detalle: string; href?: string }[];
  enlaces?: Enlace[];
  sugerencias?: Sugerencia[];
  contexto?: Contexto;
  /** Guía de instalación según el dispositivo: la pinta el cliente. */
  instalar?: boolean;
  /** Necesita la agenda privada del fisio: la completa el servidor con la sesión de quien pregunta. */
  fisio?: { dia: string | null; citas: boolean; palabras: string[] };
}

export const PREGUNTAS_INICIALES: Sugerencia[] = [
  { label: 'Instalar la app', pregunta: '¿Cómo instalo la app?' },
  { label: 'Próximo partido', pregunta: '¿Cuándo juega el primer equipo?' },
  { label: 'Últimos resultados', pregunta: '¿Cómo han quedado los partidos?' },
  { label: 'Goleadores', pregunta: '¿Quién es el máximo goleador?' },
  { label: 'Cita con el fisio', pregunta: '¿Tiene hueco el fisio mañana?' },
  { label: 'Contacto', pregunta: '¿Cómo contacto con el club?' },
];
