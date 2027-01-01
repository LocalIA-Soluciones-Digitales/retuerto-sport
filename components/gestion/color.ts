/** Color propio de una fila o grupo (variable --c de listas.module.css). Sirve en servidor y navegador. */
export const conColor = (color: string) => ({ '--c': color }) as React.CSSProperties;
