/** Categorías de los productos de la tienda. Las mismas que admite la base de datos (tienda_productos.categoria). */
export const CATEGORIAS_TIENDA = [
  ['equipacion', 'Equipación de juego', '#b3122f'], ['entrenamiento', 'Entrenamiento', '#1763c6'], ['paseo', 'Paseo y abrigo', '#7c3aed'],
  ['bolsas', 'Mochilas y bolsas', '#b45309'], ['accesorios', 'Accesorios y regalos', '#0f766e'], ['otros', 'Otros', '#64748b'],
] as const;

export const categoriaTienda = (clave: unknown) => {
  const [valor, nombre, color] = CATEGORIAS_TIENDA.find(([c]) => c === clave) ?? CATEGORIAS_TIENDA[CATEGORIAS_TIENDA.length - 1];
  return { valor, nombre, color };
};

/** Categorías que tienen algún producto, en su orden: no se ofrecen filtros vacíos. */
export const categoriasCon = (productos: readonly ({ categoria?: unknown } | Record<string, unknown>)[]): [string, string][] => {
  const hay = new Set<string>(productos.map(p => categoriaTienda(p.categoria).valor));
  return CATEGORIAS_TIENDA.filter(([c]) => hay.has(c)).map(([c, t]) => [c, t]);
};
