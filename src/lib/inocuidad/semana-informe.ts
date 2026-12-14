import { sumarDias } from "@/lib/gc";
import { diaSemana } from "./cronograma";

/** Primer sábado con informe: los anteriores no se llevaban aquí. */
export const PRIMER_SABADO = "2026-12-19";

/** Sábado en que termina la semana del informe (de domingo a sábado). */
export const sabadoDe = (f: string) => sumarDias(f, (6 - diaSemana(f) + 7) % 7);
export const domingoInicial = (sabado: string) => sumarDias(sabado, -6);
/** La semana se cierra al terminar el sábado: desde el domingo su PDF ya no cambia. */
export const cerrada = (sabado: string, hoy: string) => sabado < hoy;

/** Sábados ya cerrados, del más reciente al más antiguo. */
export function sabadosCerrados(hoy: string) {
  const out: string[] = [];
  for (let s = sumarDias(sabadoDe(hoy), -7); s >= PRIMER_SABADO; s = sumarDias(s, -7)) out.push(s);
  return out;
}
