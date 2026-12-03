import { SERIE } from "./paleta";

/** Áreas con cronograma propio (módulo Cronograma). */
export const AREAS_CON_CRONOGRAMA = ["sistemas", "inocuidad"];

/** Color de cada fase del proyecto en el Gantt y en las barras de avance. */
const COLOR_FASES: [RegExp, string][] = [
  [/an[aá]lisis|requerim/i, SERIE[0]], // azul
  [/dise[ñn]o/i, SERIE[1]], // naranja
  [/desarrollo/i, SERIE[2]], // aguamarina
  [/prueba/i, SERIE[3]], // ámbar
  [/despliegue|puesta en marcha|entrega/i, SERIE[4]], // magenta
];
const COLOR_OTRAS = [SERIE[6], SERIE[5], SERIE[7]];

export function colorFase(nombre: string | undefined, indice = 0) {
  return COLOR_FASES.find(([r]) => nombre && r.test(nombre))?.[1] ?? COLOR_OTRAS[indice % COLOR_OTRAS.length];
}

/** Color de las fases en orden, para la leyenda */
export const LEYENDA_FASES = [
  { texto: "Análisis", color: SERIE[0] },
  { texto: "Diseño", color: SERIE[1] },
  { texto: "Desarrollo", color: SERIE[2] },
  { texto: "Pruebas", color: SERIE[3] },
  { texto: "Despliegue", color: SERIE[4] },
];
