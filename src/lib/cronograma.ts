/** Áreas con cronograma propio (módulo Cronograma). */
export const AREAS_CON_CRONOGRAMA = ["sistemas", "inocuidad"];

/** Color de cada fase del proyecto en el Gantt y en las barras de avance. */
const COLOR_FASES: [RegExp, string][] = [
  [/an[aá]lisis|requerim/i, "#7c3aed"], // violeta
  [/dise[ñn]o/i, "#0891b2"], // cian
  [/desarrollo/i, "#2563eb"], // azul
  [/prueba/i, "#ea580c"], // naranja
  [/despliegue|puesta en marcha|entrega/i, "#16a34a"], // verde
];
const COLOR_OTRAS = ["#db2777", "#0d9488", "#ca8a04", "#4f46e5"];

export function colorFase(nombre: string | undefined, indice = 0) {
  return COLOR_FASES.find(([r]) => nombre && r.test(nombre))?.[1] ?? COLOR_OTRAS[indice % COLOR_OTRAS.length];
}

/** Color de las fases en orden, para la leyenda */
export const LEYENDA_FASES = [
  { texto: "Análisis", color: "#7c3aed" },
  { texto: "Diseño", color: "#0891b2" },
  { texto: "Desarrollo", color: "#2563eb" },
  { texto: "Pruebas", color: "#ea580c" },
  { texto: "Despliegue", color: "#16a34a" },
];
