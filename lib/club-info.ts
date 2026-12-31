/** Datos del club. Fuentes: sdretuertosport.es (historia, instalaciones, directiva y organigrama, 2025/26) y Wikipedia. */

export const FOUNDED = 1923;

export const milestones = [
  { year: '1923', title: 'Nace el club del barrio', text: 'Se funda la Sociedad Deportiva Retuerto Sport, en Barakaldo. Durante más de ocho décadas compite en las categorías regionales de Bizkaia.' },
  { year: '2009', title: 'Primer ascenso a Tercera', text: 'Campeón de la División de Honor de Bizkaia. La temporada 2009/10 es la primera del club en categoría nacional.' },
  { year: '2013', title: 'Segundo ascenso', text: 'Subcampeón de liga y vencedor de la promoción: el Retuerto vuelve a Tercera División.' },
  { year: '2023', title: 'Cien años de fútbol', text: 'El club cumple un siglo desde su fundación, con la cantera como seña de identidad.' },
] as const;

export const alumni = [
  { name: 'Javier Luke', text: 'Debutó en categoría regional con el Retuerto y llegó a Primera División.' },
  { name: 'Jabo', text: 'Javier Sa Pasarin. De Ibarreta a Primera División.' },
  { name: 'Iñaki Lafuente', text: 'Portero formado en la base del club. Dio el salto a la cantera del Athletic Club.' },
] as const;

export const mapsUrl = 'https://www.google.com/maps/search/?api=1&query=Campo+de+f%C3%BAtbol+de+Ibarreta+Jose+Vara+Kalea+2+Barakaldo';

/** Contacto institucional publicado por el club en sdretuertosport.es (teléfonos por área, no personales). */
export const clubContact = {
  hours: 'De lunes a viernes, de 18:00 a 20:00',
  email: 'retuertosport@hotmail.com',
  form: 'https://www.sdretuertosport.es/contacto',
  areas: [
    { name: 'Fútbol escolar', who: 'Prebenjamines, benjamines y alevines', label: '688 61 71 90', href: 'tel:+34688617190' },
    { name: 'Fútbol federado', who: 'Infantiles, cadetes, juveniles y aficionados', label: '665 71 05 82', href: 'tel:+34665710582' },
  ],
} as const;

export interface Person { name: string; role: string; photo?: string }

/** Junta directiva: el órgano de gobierno del club, elegido por los socios. Fotos en public/directiva. */
export const directiva: Person[] = [
  { name: 'Ángel María Pascual «Pascu»', role: 'Presidente', photo: 'angel-maria-pascual' },
  { name: 'José Antonio Camarena', role: 'Vicepresidente', photo: 'jose-antonio-camarena' },
  { name: 'Juan María de Bilbao', role: 'Secretario', photo: 'juan-maria-de-bilbao' },
  { name: 'Agustín Santamaría', role: 'Tesorero', photo: 'agustin-santamaria' },
  { name: 'Pedro María Angulo', role: 'Vocal', photo: 'pedro-maria-angulo' },
  { name: 'Iñaki Zaballa', role: 'Vocal', photo: 'inaki-zaballa' },
  { name: 'Vicente Ruiz', role: 'Vocal', photo: 'vicente-ruiz' },
  { name: 'Manuel Quintero', role: 'Vocal', photo: 'manuel-quintero' },
  { name: 'Pedro Mendigutxia', role: 'Vocal', photo: 'pedro-mendigutxia' },
  { name: 'Rafa Becerra', role: 'Vocal', photo: 'rafa-becerra' },
  { name: 'Juan Carlos Requena', role: 'Vocal', photo: 'juan-carlos-requena' },
  { name: 'Mirentxu Alonso Angulo', role: 'Vocal', photo: 'mirentxu-alonso-angulo' },
];

/** Organigrama deportivo: quién organiza el fútbol del día a día (equipos, entrenadores, captación). */
export const coordinacion: Person[] = [
  { name: 'Pedro García González', role: 'Director deportivo' },
  { name: 'Sergio Pouso Couso', role: 'Coordinador de fútbol escolar' },
  { name: 'Nabil Faouzi', role: 'Coordinador de fútbol escolar' },
  { name: 'Markel Machín Ontivero', role: 'Adjunto a coordinación' },
  { name: 'José Luis Romo', role: 'Coordinación de la escuelita' },
  { name: 'Iker Olazabal Jiménez', role: 'Captación' },
];
