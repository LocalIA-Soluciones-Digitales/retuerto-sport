import { Backpack, CupSoda, Gift, Milk, ShoppingBag, Umbrella, type LucideIcon } from 'lucide-react';
import { categoriaTienda } from '@/lib/gestion/tienda';

// Prendas que lucide no tiene, con su mismo trazo (24 × 24, línea de 2).
const MANGAS = 'M9 3 5 5 2.5 17.5l3.2.8L7 13v8h10v-8l1.3 5.3 3.2-.8L19 5l-4-2';
const TRAZOS = {
  equipacion: ['M8.5 2 4 4l1.3 3.6 2.2-.6v6h9V7l2.2.6L20 4l-4.5-2a3.5 3 0 0 1-7 0', 'M7.5 15.5h9l1 6.5h-4.3L12 19l-1.2 3H6.5z'],
  camiseta: ['M8 2.5 2.5 5l1.7 5L7 9.3V21h10V9.3l2.8.7L21.5 5 16 2.5a4 3.5 0 0 1-8 0', 'M10.3 11.5h3.4l-2 5.5'],
  polo: ['M8 2.5 2.5 5l1.7 5L7 9.3V21h10V9.3l2.8.7L21.5 5 16 2.5', 'M8 2.5 10 7l2-2 2 2 2-4.5z', 'M12 5v6'],
  chandal: [MANGAS, 'M9 3l3 3 3-3', 'M12 6v15', 'M7 10l3 1.5M17 10l-3 1.5'],
  sudadera: ['M7.5 6 5 7 2.5 18l3.2.7L7 14v7h10v-7l1.3 4.7 3.2-.7L19 7l-2.5-1', 'M7.5 6a4.5 4.5 0 0 1 9 0c-1 3.5-8 3.5-9 0z', 'M10.8 9v3M13.2 9v3', 'M9 21l1-4.5h4l1 4.5'],
  anorak: [MANGAS, 'M9 5.5V2h6v3.5', 'M12 5v16', 'M7 9.5h10M7 13.5h10M7 17.5h10'],
  pantalon: ['M7 2h10l2 20h-4.8L12 10 9.8 22H5z', 'M6.7 5.5h10.6'],
  corto: ['M5 5h14l2 14h-7.5L12 13l-1.5 6H3z', 'M4.7 8h14.6'],
  medias: ['M8 2h7v10.5l-6.2 7.3a3 3 0 0 1-4.6-3.9L8 11.5z', 'M8 5.5h7', 'M15 8h4v6l-5.5 6.5a3 3 0 0 1-3.5.8'],
  bufanda: ['M4 19.5V10a8 7.5 0 0 1 16 0v9.5h-5V10a3 3 0 0 0-6 0v9.5z', 'M4 13h5M4 16h5M15 13h5M15 16h5', 'M5 19.5V22M8 19.5V22M16 19.5V22M19 19.5V22'],
  gorra: ['M3 15a8 8 0 0 1 16 0', 'M3 15h13c3 0 5.5 1 6 3-3-.7-5-1-8-1H5a2 2 0 0 1-2-2z', 'M11 7V5.5', 'M11 7c2.5 2 3.5 5 3.5 8'],
  gorro: ['M5 15a7 8.5 0 0 1 14 0', 'M4 15h16v5H4z', 'M8 15v5M12 15v5M16 15v5', 'M12 6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'],
  guantes: ['M8 21v-4l-3.8-4.5a1.5 1.5 0 0 1 2.3-2L8 12V5a1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 0 1.5 1.5 0 0 1 3 1v7c0 2-1 3-1 4v4z', 'M11 5v5M14 5v5', 'M8 18h8'],
  bolsa: ['M4 9h16a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z', 'M8 20V8a4 4 0 0 1 8 0v12', 'M8 13h8'],
  balon: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M12 8l3.8 2.8-1.5 4.4H9.7l-1.5-4.4z', 'M12 8V2.5M15.8 10.8l5.5-1.7M14.3 15.2l3.3 4.6M9.7 15.2l-3.3 4.6M8.2 10.8 2.7 9.1'],
  peto: ['M8 2v4a4 4 0 0 0 8 0V2h3v5c0 2-1 3-1 5v10H6V12c0-2-1-3-1-5V2z', 'M6 15h12'],
  taza: ['M4 6h12v11a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z', 'M16 9h2a3 3 0 0 1 0 6h-2'],
  llavero: ['M12 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M12 10v3', 'M7 13h10v4c0 2.5-2.5 4-5 5-2.5-1-5-2.5-5-5z'],
} satisfies Record<string, string[]>;

type Dibujo = LucideIcon | keyof typeof TRAZOS;

/** Por el nombre; gana la primera que encaja, así que lo concreto va antes que lo general. */
const POR_NOMBRE: [RegExp, Dibujo][] = [
  [/mochila|macuto/i, Backpack], [/bolsa|zapatiller|bolso/i, 'bolsa'], [/llavero/i, 'llavero'], [/taza/i, 'taza'], [/botella|bid[oó]n|termo\b/i, Milk], [/vaso/i, CupSoda],
  [/bal[oó]n|pelota/i, 'balon'], [/paraguas/i, Umbrella], [/bufanda|braga|cuello/i, 'bufanda'], [/gorro/i, 'gorro'], [/gorra|visera/i, 'gorra'], [/guante/i, 'guantes'],
  [/^(medias?|calcet[ií]n)/i, 'medias'], [/^pantal[oó]n(es)? cort|short|bermuda/i, 'corto'], [/^(pantal|malla)/i, 'pantalon'], [/peto/i, 'peto'],
  [/sudadera/i, 'sudadera'], [/anorak|abrigo|parka|chubasquero|plum|chaquet[oó]n|cortavientos/i, 'anorak'], [/ch[aá]ndal|chaqueta/i, 'chandal'], [/polo/i, 'polo'],
  [/equipaci|conjunto/i, 'equipacion'], [/camiseta/i, 'camiseta'], [/media|calcet/i, 'medias'], [/pantal/i, 'pantalon'],
];
const POR_CATEGORIA: Record<string, Dibujo> = { equipacion: 'equipacion', entrenamiento: 'camiseta', paseo: 'chandal', bolsas: 'bolsa', accesorios: Gift };

/** Dibujo de un producto de la tienda según su nombre y, si no dice nada, según su categoría (no hay fotos). */
export function IconoProducto({ nombre, categoria, tam = 54 }: { nombre: string; categoria?: unknown; tam?: number }) {
  const D = POR_NOMBRE.find(([re]) => re.test(nombre.trim()))?.[1] ?? POR_CATEGORIA[categoriaTienda(categoria).valor] ?? ShoppingBag, grosor = tam > 40 ? 1.4 : 1.7;
  if (typeof D !== 'string') return <D size={tam} strokeWidth={grosor} aria-hidden />;
  return <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={grosor} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {TRAZOS[D].map(d => <path key={d} d={d} />)}
  </svg>;
}
