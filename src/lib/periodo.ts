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

/* -------------------- Vista por mes, bimestre, trimestre o año -------------------- */

export type Vista = "mes" | "bimestre" | "trimestre" | "semestre" | "anio";

/** Cuántos meses abarca cada vista y en cuántas partes se divide el año. */
export const VISTAS: { vista: Vista; label: string; meses: number }[] = [
  { vista: "mes", label: "Mes", meses: 1 },
  { vista: "bimestre", label: "Bimestre", meses: 2 },
  { vista: "trimestre", label: "Trimestre", meses: 3 },
  { vista: "semestre", label: "Semestre", meses: 6 },
  { vista: "anio", label: "Año", meses: 12 },
];

const MES_CORTO = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Set", "Oct", "Nov", "Dic"];
const MES_LARGO = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Setiembre", "Octubre", "Noviembre", "Diciembre"];

export const mesesPorVista = (vista: Vista) => VISTAS.find((x) => x.vista === vista)!.meses;
export const partesDe = (vista: Vista) => 12 / mesesPorVista(vista);
/** Parte del año (1…) que contiene ese mes */
export const parteDelMes = (vista: Vista, mes: number) => Math.ceil(mes / mesesPorVista(vista));

/** Meses (1-12) de una parte: bimestre 2 → [3, 4] */
export function mesesDeParte(vista: Vista, n: number) {
  const k = mesesPorVista(vista);
  return Array.from({ length: k }, (_, i) => (n - 1) * k + i + 1);
}

/** Nombre corto de una parte: «Ene», «Ene – Feb», «Ene – Mar», «Año» */
export function nombreParte(vista: Vista, n: number, largo = false) {
  if (vista === "anio") return "Todo el año";
  const m = mesesDeParte(vista, n);
  if (m.length === 1) return largo ? MES_LARGO[m[0] - 1] : MES_CORTO[m[0] - 1];
  return `${MES_CORTO[m[0] - 1]} – ${MES_CORTO[m[m.length - 1] - 1]}`;
}

/** Texto del periodo para encabezados: «Año 2026», «Trimestre 4 · 2026 (Oct – Dic)», «Noviembre 2026» */
export function etiquetaVista(anio: number, vista: Vista, n: number) {
  if (vista === "anio") return `Año ${anio}`;
  if (vista === "mes") return `${MES_LARGO[n - 1]} ${anio}`;
  return `${vista === "bimestre" ? "Bimestre" : vista === "trimestre" ? "Trimestre" : "Semestre"} ${n} · ${anio} (${nombreParte(vista, n)})`;
}

const dosDigitos = (x: number) => String(x).padStart(2, "0");
const ultimoDia = (anio: number, mes: number) => new Date(Date.UTC(anio, mes, 0)).getUTCDate();

/** Fechas de la parte (AAAA-MM-DD), sin pasar de hoy */
export function rangoDeParte(anio: number, vista: Vista, n: number, hoy: string) {
  const m = mesesDeParte(vista, n);
  const desde = `${anio}-${dosDigitos(m[0])}-01`;
  const fin = `${anio}-${dosDigitos(m[m.length - 1])}-${dosDigitos(ultimoDia(anio, m[m.length - 1]))}`;
  return { desde, hasta: fin > hoy ? hoy : fin };
}

/** Si un rango de fechas coincide con una parte exacta (o con la parte en curso hasta hoy), la devuelve */
export function parteDeRango(desde: string, hasta: string, hoy: string, preferida?: string | null, permitidas?: Vista[]): { anio: number; vista: Vista; n: number } | null {
  const anio = Number(desde.slice(0, 4));
  if (hasta.slice(0, 4) !== desde.slice(0, 4)) return null;
  // A inicios de año varias vistas dan las mismas fechas: primero la que se eligió
  const orden = VISTAS.filter((x) => !permitidas || permitidas.includes(x.vista)).reverse().sort((a, b) => Number(b.vista === preferida) - Number(a.vista === preferida));
  for (const { vista } of orden) {
    for (let n = 1; n <= partesDe(vista); n++) {
      const r = rangoDeParte(anio, vista, n, hoy);
      if (r.desde === desde && r.hasta === hasta) return { anio, vista, n };
    }
  }
  return null;
}

/** Lee ?vista=&n=&anio= (por defecto: el año en curso, o el mes si porDefecto = "mes") */
export function leerVista(sp: Record<string, string | string[] | undefined>, hoy: string, porDefecto: Vista = "anio") {
  const v = param(sp, "vista");
  const vista: Vista = VISTAS.some((x) => x.vista === v) ? (v as Vista) : porDefecto;
  const anioHoy = Number(hoy.slice(0, 4));
  const mesHoy = Number(hoy.slice(5, 7));
  const a = Number(param(sp, "anio"));
  const anio = Number.isInteger(a) && a >= 2020 && a <= anioHoy + 1 ? a : anioHoy;
  const k = Number(param(sp, "n"));
  const n = Number.isInteger(k) && k >= 1 && k <= partesDe(vista) ? k : parteDelMes(vista, anio === anioHoy ? mesHoy : 12);
  // Meses que ya empezaron (los futuros no tienen datos)
  const meses = mesesDeParte(vista, n).filter((m) => anio < anioHoy || m <= mesHoy);
  return { anio, vista, n, meses: meses.length ? meses : [mesesDeParte(vista, n)[0]] };
}
