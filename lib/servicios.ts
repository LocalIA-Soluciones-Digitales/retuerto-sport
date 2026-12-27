/**
 * Servicios del club para familias y aficionados. Cada uno tiene su página pública
 * (/servicios/<slug>) que explica cómo funciona y lleva a «Mi club», donde se hace.
 * Nada de precios ni condiciones que el club no haya decidido: se remite al club.
 */
export type IconoServicio = 'fisio' | 'loteria' | 'socio' | 'eventos' | 'tienda' | 'jugar' | 'app';

export interface Servicio {
  slug: string;
  titulo: string;
  /** Una línea para menús y tarjetas. */
  resumen: string;
  icono: IconoServicio;
  intro: string;
  pasos: [string, string][];
  cta: { href: string; label: string };
  /** Segunda acción, p. ej. contactar con el club. */
  otra?: { href: string; label: string };
  nota?: string;
  /** Se hace desde «Mi club» con el email de la familia. */
  conAcceso: boolean;
}

export const SERVICIOS: Servicio[] = [
  {
    slug: 'fisio', titulo: 'Fisioterapia', icono: 'fisio', conAcceso: true,
    resumen: 'Pide cita para tu jugador con el fisio del club',
    intro: 'El club tiene servicio de fisioterapia para sus jugadores y jugadoras. Desde «Mi club» ves los huecos libres y reservas la cita en un momento; el fisio organiza su agenda y te avisa si hay algún cambio.',
    pasos: [
      ['Entra en Mi club', 'Con el email que diste al club. Te llega un enlace para entrar, sin contraseñas.'],
      ['Elige jugador, tipo y hora', 'Solo aparecen los huecos que el fisio tiene libres.'],
      ['El fisio la confirma', 'La ves en «Mi club». Si hay que moverla o cancelarla, te avisamos ahí.'],
    ],
    cta: { href: '/mi-club/fisio', label: 'Pedir cita' },
    nota: 'Lo que escribas como motivo de la cita solo lo ve el fisio.',
  },
  {
    slug: 'loteria', titulo: 'Lotería', icono: 'loteria', conAcceso: true,
    resumen: 'Reserva participaciones a nombre de cada persona',
    intro: 'La lotería es una de las formas en que las familias ayudan al club. Reserva las participaciones que quieras, cada reserva a nombre de quien la va a jugar, y recógelas en el club.',
    pasos: [
      ['Entra en Mi club', 'Con el email que diste al club.'],
      ['Reserva por persona', 'Elige cuántas y para quién: tus jugadores, tú o cualquier otra persona.'],
      ['Recoge y paga en el club', 'Tus reservas quedan apuntadas y el club las tiene preparadas.'],
    ],
    cta: { href: '/mi-club/loteria', label: 'Reservar lotería' },
    nota: 'De momento solo se reserva: el pago se hace en el club. El pago online llegará más adelante.',
  },
  {
    slug: 'socios', titulo: 'Hazte socio', icono: 'socio', conAcceso: true,
    resumen: 'Apoya al club toda la temporada y ten tu carnet en el móvil',
    intro: 'Ser socio es la forma de apoyar al Retuerto durante toda la temporada: la cantera, el campo de Ibarreta y los desplazamientos de todos los equipos. Las familias del club lo piden desde «Mi club» y tienen allí su carnet digital.',
    pasos: [
      ['Pide el alta', 'Si ya eres familia del club, desde «Mi club». Si no, escríbenos.'],
      ['El club te confirma la cuota', 'Te contamos el importe de esta temporada y cómo pagarlo.'],
      ['Tu carnet, en el móvil', 'Con tu número de socio, en «Mi club».'],
    ],
    cta: { href: '/mi-club/socio', label: 'Quiero hacerme socio' },
    otra: { href: 'mailto:retuertosport@hotmail.com?subject=Quiero%20hacerme%20socio', label: 'No soy familia del club: escribir' },
  },
  {
    slug: 'eventos', titulo: 'Campus y eventos', icono: 'eventos', conAcceso: true,
    resumen: 'Inscríbete en campus, torneos y actividades del club',
    intro: 'Cuando el club organiza un campus, un torneo o cualquier actividad, la inscripción se abre en «Mi club»: eliges a quién apuntas y ves las plazas que quedan.',
    pasos: [
      ['Entra en Mi club', 'Con el email que diste al club.'],
      ['Elige la actividad', 'Verás las fechas, el precio si lo tiene y las plazas libres.'],
      ['Apunta a tus jugadores', 'La inscripción queda registrada y el club te avisa de los detalles.'],
    ],
    cta: { href: '/mi-club/eventos', label: 'Ver actividades' },
  },
  {
    slug: 'tienda', titulo: 'Equipación y tienda', icono: 'tienda', conAcceso: true,
    resumen: 'Pide la equipación y la ropa del club',
    intro: 'Pide desde «Mi club» la equipación y la ropa del club con su talla, y recógela cuando esté lista.',
    pasos: [
      ['Entra en Mi club', 'Con el email que diste al club.'],
      ['Elige prenda y talla', 'Solo aparece lo que el club tiene disponible.'],
      ['Recógela en el club', 'Te avisamos cuando tu pedido esté listo.'],
    ],
    cta: { href: '/mi-club/tienda', label: 'Ir a la tienda' },
  },
  {
    slug: 'jugar', titulo: 'Jugar en el Retuerto', icono: 'jugar', conAcceso: false,
    resumen: 'Inscripciones para fútbol federado y escolar',
    intro: '¿Quieres jugar en el Retuerto o apuntar a tu hijo o hija? Llama o escribe al club y te contamos plazas, categorías y cómo hacer la inscripción.',
    pasos: [
      ['Contacta con el club', 'Fútbol federado: 665 71 05 82. Fútbol escolar: 688 61 71 90.'],
      ['Te contamos plazas y categoría', 'Según el año de nacimiento y el equipo.'],
      ['Ya en el club, tienes Mi club', 'Para citas de fisio, lotería, pagos e inscripciones.'],
    ],
    cta: { href: 'tel:+34665710582', label: 'Llamar · fútbol federado' },
    otra: { href: 'tel:+34688617190', label: 'Llamar · fútbol escolar' },
    nota: 'Atención de lunes a viernes, de 18:00 a 20:00. También en retuertosport@hotmail.com.',
  },
  {
    slug: 'app', titulo: 'La app del club', icono: 'app', conAcceso: false,
    resumen: 'Partidos en tu calendario y la web como app en el móvil',
    intro: 'Instala la web en el móvil como si fuera una app, marca tu equipo favorito y añade sus partidos al calendario para tenerlos siempre al día.',
    pasos: [
      ['Instala la app', 'Desde el navegador del móvil, en un par de toques.'],
      ['Marca tu equipo', 'Sus partidos aparecen primero en la portada.'],
      ['Añade sus partidos al calendario', 'Desde la ficha de cada equipo.'],
    ],
    cta: { href: '/ajustes', label: 'Instalar la app' },
    otra: { href: '/familias', label: 'Guía para familias' },
  },
];

export const servicio = (slug: string) => SERVICIOS.find(s => s.slug === slug);
