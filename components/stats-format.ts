import type { CSSProperties } from 'react';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const month = (iso: string) => MONTHS[Number(iso.slice(5, 7)) - 1];
/** Sin toLocaleDateString: las abreviaturas cambian entre Node y los navegadores y rompían la hidratación. */
export const dayMonth = (iso: string) => `${Number(iso.slice(8, 10))} ${month(iso)}`;
export const num = (value: number, digits = 0) => value.toLocaleString('es-ES', { maximumFractionDigits: digits, minimumFractionDigits: digits });
export const signed = (value: number) => `${value > 0 ? '+' : ''}${num(value)}`;
export const share = (value: number, total: number) => total ? Math.round((value / total) * 100) : 0;
export const count = (value: number, one: string, many: string) => `${num(value)} ${value === 1 ? one : many}`;
export const vars = (values: Record<string, string | number>) => values as CSSProperties;
