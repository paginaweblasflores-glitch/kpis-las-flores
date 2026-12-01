/**
 * Registro diario (Ventas y Marketing).
 * Cada área registra cuando quiere; el mes se arma solo a partir de los
 * movimientos: se suman las ventas, se toma el último total del CRM,
 * se cuentan los convenios, etc. Así el resto del sistema (panel,
 * indicadores, % sobre ventas) sigue trabajando con valores mensuales.
 */
import type { Area, Indicador, Movimiento, Valores } from "./types";

/** Clave del total por red dentro de los valores: gastado_facebook, gastado_tiktok... */
export const claveRed = (base: string, red: string) => `${base}_${red}`;

/** Total de una línea: un monto suelto o la suma de sus montos por red. */
export function totalLinea(l: number | { montos: Record<string, number> }) {
  return typeof l === "number" ? l : Object.values(l.montos).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
}

/** Plural simple en español: Venta → Ventas, Publicidad → Publicidades. */
export const plural = (x: string) => (/[aeiouáéó]$/i.test(x) ? `${x}s` : `${x}es`);

/** Semana de una fecha: de lunes a domingo (AAAA-MM-DD). */
export function semanaDe(fecha: string) {
  const { anio, mes, dia } = partesFecha(fecha);
  const d = new Date(Date.UTC(anio, mes - 1, dia));
  const desdeLunes = (d.getUTCDay() + 6) % 7; // lunes = 0 … domingo = 6
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  const lunes = new Date(d.getTime() - desdeLunes * 864e5);
  return { lunes: iso(lunes), domingo: iso(new Date(lunes.getTime() + 6 * 864e5)) };
}

/** «lun 26 oct. – dom 1 nov.» */
export function textoSemana(fecha: string) {
  const { lunes, domingo } = semanaDe(fecha);
  const f = (x: string) => {
    const { anio, mes, dia } = partesFecha(x);
    return new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(anio, mes - 1, dia))).replace(",", "");
  };
  return `${f(lunes)} – ${f(domingo)}`;
}

export const esDiaria = (a: Pick<Area, "modo"> | null | undefined) => a?.modo === "diario";

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Fecha de hoy en Perú (AAAA-MM-DD), sin depender de la zona del servidor. */
export function hoyLima() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function partesFecha(f: string) {
  const [y, m, d] = f.split("-").map(Number);
  return { anio: y, mes: m, dia: d };
}

type MovAgregable = Pick<Movimiento, "fecha" | "tipo" | "valores" | "creado_en">;

/** Ordena por fecha y hora de registro (el último queda al final). */
const cronologico = (a: MovAgregable, b: MovAgregable) => (a.fecha === b.fecha ? a.creado_en.localeCompare(b.creado_en) : a.fecha.localeCompare(b.fecha));

/** Valores de un día o de un mes (o cualquier rango) a partir de sus movimientos. */
export function agregar(ind: Indicador, movs: MovAgregable[]): Valores | null {
  const cap = ind.captura;
  if (!cap || movs.length === 0) return null;
  const orden = [...movs].sort(cronologico);
  const registros = orden.filter((m) => m.tipo === "registro");
  const out: Valores = {};

  if (cap.lineas) {
    // total y, si hay redes, el total de cada red (gastado_facebook, gastado_instagram...)
    for (const k of [cap.lineas.key, ...(cap.lineas.redes ?? []).map((r) => claveRed(cap.lineas!.key, r.key))]) {
      out[k] = registros.length ? registros.reduce((s, m) => s + (isNum(m.valores[k]) ? m.valores[k]! : 0), 0) : null;
    }
  }
  if (cap.conteo) out[cap.conteo] = registros.length;
  for (const c of cap.campos ?? []) {
    const nums = registros.map((m) => m.valores[c.key]).filter(isNum);
    out[c.key] = nums.length === 0 ? null : c.agrega === "suma" ? nums.reduce((a, b) => a + b, 0) : nums[nums.length - 1];
  }
  if (cap.presupuesto) {
    const p = orden.filter((m) => m.tipo === "presupuesto" && isNum(m.valores[cap.presupuesto!.key]));
    out[cap.presupuesto.key] = p.length ? p[p.length - 1].valores[cap.presupuesto.key]! : null;
    // Sin gastos registrados todavía, el gasto del mes es 0 (si ya hay presupuesto)
    if (cap.lineas && out[cap.lineas.key] === null && p.length) out[cap.lineas.key] = 0;
  }
  return out;
}

/** Agrupa movimientos por empresa + indicador + mes y arma los valores mensuales. */
export type MovMes = MovAgregable & Pick<Movimiento, "empresa_id" | "indicador_id">;

export function valoresMensuales(indicadores: Indicador[], movs: MovMes[]) {
  const porId = new Map(indicadores.map((i) => [i.id, i]));
  const grupos = new Map<string, MovMes[]>();
  for (const m of movs) {
    const { anio, mes } = partesFecha(m.fecha);
    const k = `${m.empresa_id}|${m.indicador_id}|${anio}|${mes}`;
    const g = grupos.get(k);
    if (g) g.push(m);
    else grupos.set(k, [m]);
  }
  const out = new Map<string, Valores>();
  for (const [k, g] of grupos) {
    const ind = porId.get(g[0].indicador_id);
    if (!ind) continue;
    const v = agregar(ind, g);
    if (v) out.set(k, v);
  }
  return out;
}

/** Valor principal de un conjunto de valores (para gráficos por día). */
export function principalDe(ind: Indicador, v: Valores | null): number | null {
  if (!v) return null;
  switch (ind.calculo) {
    case "ratio": {
      const num = ind.campos.find((c) => c.rol === "num");
      const den = ind.campos.find((c) => c.rol === "den");
      const n = num ? v[num.key] : null;
      const d = den ? v[den.key] : null;
      return isNum(n) && isNum(d) && d > 0 ? (n / d) * 100 : null;
    }
    case "rating":
      return isNum(v.calificacion) ? v.calificacion : null;
    case "saldo": {
      // Casos (incidencias, hallazgos, reclamos): % resueltos sobre los nuevos del periodo.
      // El saldo pendiente acumulado de meses anteriores lo calcula el motor mensual.
      const ab = v.abiertos;
      const re = v.resueltos;
      return isNum(ab) && isNum(re) && ab > 0 ? Math.min(100, (re / ab) * 100) : null;
    }
    default: {
      const nums = ind.campos.filter((c) => !c.extra).map((c) => v[c.key]);
      if (nums.every((x) => !isNum(x))) return null;
      return nums.reduce<number>((a, b) => a + (isNum(b) ? b : 0), 0);
    }
  }
}
