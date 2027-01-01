import { Backpack, CupSoda, Shirt, ShoppingBag, Volleyball, type LucideIcon } from 'lucide-react';

const ICONOS: [RegExp, LucideIcon][] = [
  [/mochila|bolsa|macuto|zapatiller/i, Backpack], [/botella|taza|vaso|term[oó]/i, CupSoda], [/bal[oó]n/i, Volleyball],
  [/equipaci|camiseta|ch[aá]ndal|sudadera|anorak|chaqueta|polo|pantal|abrigo|parka|chubasquero|peto|ropa/i, Shirt],
];

/** Dibujo de un producto de la tienda según su nombre (no hay fotos). */
export function IconoProducto({ nombre }: { nombre: string }) {
  const Icono = !nombre.trim() ? Shirt : ICONOS.find(([re]) => re.test(nombre))?.[1] ?? ShoppingBag;
  return <Icono size={54} strokeWidth={1.4} aria-hidden />;
}
