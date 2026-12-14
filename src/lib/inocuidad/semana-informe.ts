import { sumarDias } from "@/lib/gc";
import { diaSemana } from "./cronograma";

/** Sábado en que se entrega el informe de una inspección: el primero desde su último día. */
export const sabadoDe = (hasta: string) => sumarDias(hasta, (6 - diaSemana(hasta) + 7) % 7);

/** Terminado su sábado, el PDF de una hoja completa queda guardado y ya no cambia. */
export const informeCerrado = (h: { fecha_inspeccion: string; completa: boolean }, hoy: string) => h.completa && sabadoDe(h.fecha_inspeccion) < hoy;
