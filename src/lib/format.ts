import type { UnidadCampo, UnidadIndicador } from "./types";

export const MESES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
export const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Set", "Oct", "Nov", "Dic"];

export const NO_CALCULABLE = "No calculable";
export const PENDIENTE = "Pendiente";

const nfEntero = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 0 });
const nfSoles = new Intl.NumberFormat("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nfDec1 = new Intl.NumberFormat("es-PE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Calificaciones y cifras con decimales: se muestran tal como se registraron (3.78, 4.3) */
const nfDec2 = new Intl.NumberFormat("es-PE", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

export function nombreMes(mes: number) {
  return MESES[mes - 1] ?? "";
}

export function periodoLabel(anio: number, mes: number) {
  return `${nombreMes(mes)} ${anio}`;
}

/** Mes de reporte por defecto: el mes cerrado anterior a hoy. */
export function periodoPorDefecto(hoy = new Date()) {
  const lima = new Date(hoy.toLocaleString("en-US", { timeZone: "America/Lima" }));
  let anio = lima.getFullYear();
  let mes = lima.getMonth(); // 0-based → el mes anterior en base 1
  if (mes === 0) {
    mes = 12;
    anio -= 1;
  }
  return { anio, mes };
}

export function mesAnterior(anio: number, mes: number) {
  return mes === 1 ? { anio: anio - 1, mes: 12 } : { anio, mes: mes - 1 };
}

export function ultimosMeses(anio: number, mes: number, n = 12) {
  const out: { anio: number; mes: number }[] = [];
  let p = { anio, mes };
  for (let i = 0; i < n; i++) {
    out.unshift(p);
    p = mesAnterior(p.anio, p.mes);
  }
  return out;
}

export function fmtNumero(v: number | null | undefined, unidad: UnidadIndicador | UnidadCampo = "numero") {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  switch (unidad) {
    case "soles":
      return `S/ ${nfSoles.format(v)}`;
    case "porcentaje":
      return `${nfDec1.format(v)} %`;
    case "rating":
      return `${nfDec2.format(v)} / 5`;
    case "posicion":
      return `N.º ${nfEntero.format(v)}`;
    default:
      return Number.isInteger(v) ? nfEntero.format(v) : nfDec2.format(v);
  }
}

/** Formato compacto para ejes de gráficos. */
export function fmtCompacto(v: number, unidad: UnidadIndicador = "numero") {
  const abs = Math.abs(v);
  const pre = unidad === "soles" ? "S/ " : "";
  const suf = unidad === "porcentaje" ? "%" : "";
  if (abs >= 1_000_000) return `${pre}${(v / 1_000_000).toFixed(1)}M${suf}`;
  if (abs >= 1_000) return `${pre}${(v / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k${suf}`;
  return `${pre}${Number.isInteger(v) ? v : v.toFixed(1)}${suf}`;
}

export function fmtVariacion(v: number | null, unidad: UnidadIndicador) {
  if (v === null) return NO_CALCULABLE;
  const signo = v > 0 ? "+" : v < 0 ? "−" : "";
  const abs = Math.abs(v);
  if (unidad === "porcentaje") return `${signo}${nfDec1.format(abs)} pp`;
  if (unidad === "soles") return `${signo}S/ ${nfSoles.format(abs)}`;
  if (unidad === "rating") return `${signo}${nfDec2.format(abs)}`;
  return `${signo}${Number.isInteger(abs) ? nfEntero.format(abs) : nfDec1.format(abs)}`;
}

export function fmtPct(v: number | null) {
  if (v === null) return NO_CALCULABLE;
  const signo = v > 0 ? "+" : v < 0 ? "−" : "";
  return `${signo}${nfDec1.format(Math.abs(v))} %`;
}

export function fmtFecha(iso: string | null | undefined, conHora = false) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("es-PE", {
    timeZone: "America/Lima",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(conHora ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
