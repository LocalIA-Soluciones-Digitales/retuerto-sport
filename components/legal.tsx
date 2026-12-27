/**
 * Marca visible para los datos legales que el club aún debe confirmar.
 * Mientras quede alguna, los textos legales NO están listos para publicarse.
 */
export function Pendiente({ children = 'PENDIENTE DE CONFIRMAR' }: { children?: React.ReactNode }) {
  return <mark style={{ background: '#fde68a', color: '#111', padding: '0 4px', fontWeight: 700 }}>[{children}]</mark>;
}

export const CLUB_EMAIL = 'retuertosport@hotmail.com';
export const REGISTRO = 'CD0000434';
