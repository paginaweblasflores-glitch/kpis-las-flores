import { periodoPorDefecto } from "./format";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function param(sp: Record<string, string | string[] | undefined>, k: string) {
  const v = sp[k];
  return Array.isArray(v) ? v[0] : v;
}

/** Lee ?anio=&mes= de la URL (por defecto: mes cerrado anterior). */
export function leerPeriodo(sp: Record<string, string | string[] | undefined>) {
  const def = periodoPorDefecto();
  const a = Number(param(sp, "anio"));
  const m = Number(param(sp, "mes"));
  const anio = Number.isInteger(a) && a >= 2020 && a <= 2100 ? a : def.anio;
  const mes = Number.isInteger(m) && m >= 1 && m <= 12 ? m : def.mes;
  return { anio, mes };
}

export function aniosDisponibles() {
  const actual = periodoPorDefecto().anio;
  const out: number[] = [];
  for (let a = 2025; a <= actual + 1; a++) out.push(a);
  return out;
}
