/**
 * Colores de las gráficas. Paleta categórica validada (se distingue también con
 * daltonismo) en un orden fijo: el color sigue a la serie, nunca a su posición en pantalla.
 * El verde de la marca queda para botones y textos, no para datos.
 */
export const SERIE = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"] as const;

/** Color de la serie n (0, 1, 2…) */
export const colorSerie = (i: number) => SERIE[((i % SERIE.length) + SERIE.length) % SERIE.length];

/** Gráficas de una sola serie: siempre el petróleo del sistema */
export const COLOR_UNICO = "#3a7f8c";

/** Elementos de apoyo: discretos y en gris, para que destaquen los datos */
export const NEUTRO = {
  grilla: "#ebe7e2",
  eje: "#cbc3ba",
  texto: "#5c5650",
  cursor: "rgba(49,45,42,0.05)",
  tendencia: "#f47230", // naranja: la tendencia siempre se distingue de los datos
  meta: "#4a4541",
} as const;
