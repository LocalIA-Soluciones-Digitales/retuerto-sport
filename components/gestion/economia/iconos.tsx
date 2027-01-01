import {
  Banknote, Bus, CalendarDays, CircleDollarSign, Coffee, CreditCard, Flag, HandCoins, Handshake, HeartPulse, Landmark,
  Package, Receipt, Shield, Shirt, ShoppingBag, Ticket, Trophy, Warehouse, type LucideIcon,
} from 'lucide-react';

// Icono y color de cada categoría contable (por su `clave`) y de cada origen de cargo.
const CATEGORIA: Record<string, [LucideIcon, string]> = {
  cuotas: [HandCoins, '#1763c6'], loteria: [Ticket, '#b4102f'], tienda: [ShoppingBag, '#7c3aed'], eventos: [CalendarDays, '#c05a00'],
  fisio: [HeartPulse, '#0e7f8c'], patrocinio: [Handshake, '#157a43'], subvenciones: [Landmark, '#475569'], cantina: [Coffee, '#92551b'],
  otros: [CircleDollarSign, '#64748b'], federacion: [Trophy, '#1763c6'], arbitrajes: [Flag, '#a16207'], material: [Package, '#c05a00'],
  equipaciones: [Shirt, '#7c3aed'], desplazamientos: [Bus, '#0e7f8c'], instalaciones: [Warehouse, '#475569'],
  eventos_gasto: [CalendarDays, '#c05a00'], gestoria: [Landmark, '#475569'], fisio_gasto: [HeartPulse, '#0e7f8c'], seguros: [Shield, '#157a43'], loteria_compra: [Ticket, '#b4102f'],
};
const ORIGEN: Record<string, string> = { cuota: 'cuotas', loteria: 'loteria', tienda: 'tienda', evento: 'eventos', fisio: 'fisio' };
const CUENTA: Record<string, [LucideIcon, string, string]> = {
  banco: [Landmark, '#1763c6', 'Banco'], caja: [Banknote, '#157a43', 'Caja (efectivo)'], pasarela: [CreditCard, '#7c3aed', 'Pagos online'], otro: [CircleDollarSign, '#64748b', 'Otra'],
};

export const colorCategoria = (clave?: string | null) => CATEGORIA[clave ?? '']?.[1] ?? '#64748b';
export const colorOrigen = (origen?: string | null) => colorCategoria(ORIGEN[origen ?? '']);
export const cuentaDe = (tipo: string) => { const [Icono, color, nombre] = CUENTA[tipo] ?? CUENTA.otro!; return { Icono, color, nombre }; };

export function IconoCategoria({ clave, size = 18 }: { clave?: string | null; size?: number }) {
  const I = CATEGORIA[clave ?? '']?.[0] ?? Receipt;
  return <I size={size} aria-hidden />;
}
export const IconoOrigen = ({ origen, size }: { origen?: string | null; size?: number }) => <IconoCategoria clave={ORIGEN[origen ?? '']} size={size} />;
