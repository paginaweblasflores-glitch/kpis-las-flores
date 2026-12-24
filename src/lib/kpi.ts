/**
 * Motor de cálculo de KPIs.
 * Reglas (Propuesta V.03):
 *  - variación = actual − anterior; crecimiento = (actual / anterior − 1) × 100
 *  - Sin mes anterior o anterior = 0 → «No calculable» (null), nunca 0 %.
 *  - Campo vacío = pendiente de reporte; 0 = valor comprobado igual a cero.
 */
import { mesAnterior } from "./format";
import type { EstadoRegistro, Indicador, Meta, UnidadIndicador, Valores } from "./types";

export interface Punto {
  valores: Valores;
  estado: EstadoRegistro;
  evidencia?: string | null;
}

/** Devuelve los valores registrados de un indicador para una empresa y mes. */
export type Lector = (codigo: string, anio: number, mes: number) => Punto | null;

export type Semaforo = "verde" | "amarillo" | "rojo";

export interface Extra {
  label: string;
  valor: number | null;
  unidad: UnidadIndicador | "posicion";
  texto?: string;
  /** variación respecto al mes anterior, si aplica */
  variacion?: number | null;
  /** true si la variación es favorable */
  favorable?: boolean | null;
}

export interface Desglose {
  label: string;
  valor: number | null;
  anterior: number | null;
  variacion: number | null;
  crecimiento: number | null;
  unidad: UnidadIndicador;
  detalle?: string;
}

export interface Resultado {
  /** completo: todos los datos obligatorios; parcial: faltan algunos; pendiente: sin registro */
  disponibilidad: "completo" | "parcial" | "pendiente";
  estado: EstadoRegistro | null;
  principal: number | null;
  anterior: number | null;
  variacion: number | null;
  crecimiento: number | null;
  /** true si el cambio va en la dirección deseada */
  favorable: boolean | null;
  unidad: UnidadIndicador;
  /** texto auxiliar bajo el valor principal, p. ej. "45 de 50" */
  detalle?: string;
  /** motivo cuando el principal no es calculable (denominador 0, etc.) */
  motivo?: string;
  extras: Extra[];
  desglose: Desglose[];
  semaforo: Semaforo | null;
  meta: Meta | null;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function variacion(actual: number | null, anterior: number | null) {
  if (!isNum(actual) || !isNum(anterior)) return null;
  return redondear(actual - anterior);
}

export function crecimiento(actual: number | null, anterior: number | null) {
  if (!isNum(actual) || !isNum(anterior) || anterior === 0) return null;
  return redondear((actual / anterior - 1) * 100);
}

function redondear(v: number, d = 4) {
  const f = 10 ** d;
  return Math.round(v * f) / f;
}

function sumar(vals: (number | null | undefined)[]) {
  return vals.reduce<number>((a, b) => a + (isNum(b) ? b : 0), 0);
}

/** Un ratio en % va por 100; en soles es un promedio (venta / platos). */
export const factorRatio = (ind: Pick<Indicador, "unidad">) => (ind.unidad === "porcentaje" ? 100 : 1);

/** Campos obligatorios sin dato. */
export function camposFaltantes(ind: Indicador, valores: Valores | undefined) {
  return ind.campos.filter((c) => !c.opcional && !isNum(valores?.[c.key]));
}

interface Base {
  principal: number | null;
  detalle?: string;
  motivo?: string;
  desglose: Omit<Desglose, "anterior" | "variacion" | "crecimiento">[];
}

/** Calcula el valor principal de un indicador a partir de sus campos (sin historia). */
function calcularBase(ind: Indicador, v: Valores): Base {
  switch (ind.calculo) {
    case "valor": {
      // Los campos «extra» (p. ej. cumpleañeros del CRM) no suman al valor principal
      const suman = ind.campos.filter((c) => !c.extra);
      const req = suman.filter((c) => !c.opcional);
      if (req.some((c) => !isNum(v[c.key]))) return { principal: null, desglose: [] };
      const total = sumar(suman.map((c) => v[c.key]));
      const desglose =
        suman.length > 1
          ? suman.map((c) => ({ label: c.label, valor: isNum(v[c.key]) ? v[c.key] : null, unidad: ind.unidad }))
          : [];
      return { principal: total, desglose };
    }
    case "ratio": {
      const grupos = new Map<string, { num: number | null; den: number | null; opcional: boolean }>();
      for (const c of ind.campos) {
        const g = c.grupo ?? "General";
        const actual = grupos.get(g) ?? { num: null, den: null, opcional: !!c.opcional };
        const val = isNum(v[c.key]) ? (v[c.key] as number) : null;
        if (c.rol === "num") actual.num = val;
        if (c.rol === "den") actual.den = val;
        grupos.set(g, actual);
      }
      let num = 0;
      let den = 0;
      let incompleto = false;
      const desglose: Base["desglose"] = [];
      for (const [label, g] of grupos) {
        const completo = isNum(g.num) && isNum(g.den);
        if (!completo && !g.opcional) incompleto = true;
        if (completo) {
          num += g.num!;
          den += g.den!;
        }
        if (grupos.size > 1) {
          desglose.push({
            label,
            valor: completo && g.den! > 0 ? (g.num! / g.den!) * 100 : null,
            unidad: "porcentaje",
            detalle: completo ? `${g.num} de ${g.den}` : g.opcional ? "No aplica / sin dato" : "Pendiente",
          });
        }
      }
      if (incompleto) return { principal: null, desglose };
      if (den === 0) return { principal: null, detalle: `${num} de ${den}`, motivo: "Base igual a cero", desglose };
      const f = factorRatio(ind);
      return { principal: (num / den) * f, detalle: f === 1 ? `S/ ${fmtN(num)} entre ${fmtN(den)}` : `${fmtN(num)} de ${fmtN(den)}`, desglose };
    }
    case "rating": {
      const cal = v.calificacion;
      return { principal: isNum(cal) ? cal : null, desglose: [] };
    }
    case "saldo":
      // se resuelve en calcular() porque depende del historial
      return { principal: null, desglose: [] };
  }
}

function fmtN(n: number) {
  return new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 }).format(n);
}

/** Saldo pendiente acumulado hasta un mes (inclusive) a partir del historial. */
function saldoHasta(ind: Indicador, leer: Lector, anio: number, mes: number, limite = 120) {
  let saldo = 0;
  const meses: { anio: number; mes: number }[] = [];
  let p = { anio, mes };
  for (let i = 0; i < limite; i++) {
    meses.unshift(p);
    p = mesAnterior(p.anio, p.mes);
  }
  for (const m of meses) {
    const pt = leer(ind.codigo, m.anio, m.mes);
    if (!pt) continue;
    const ab = pt.valores.abiertos;
    const re = pt.valores.resueltos;
    if (isNum(ab) && isNum(re)) saldo = Math.max(0, saldo + ab - re);
  }
  return saldo;
}

function principalSaldo(ind: Indicador, leer: Lector, anio: number, mes: number) {
  const pt = leer(ind.codigo, anio, mes);
  const ab = pt?.valores.abiertos;
  const re = pt?.valores.resueltos;
  if (!isNum(ab) || !isNum(re)) return { principal: null as number | null, pendientePrevio: null as number | null, pendiente: null as number | null, ab, re };
  const prev = mesAnterior(anio, mes);
  const pendientePrevio = saldoHasta(ind, leer, prev.anio, prev.mes);
  const carga = pendientePrevio + ab;
  const pendiente = Math.max(0, carga - re);
  const principal = carga > 0 ? Math.min(100, (re / carga) * 100) : null;
  return { principal, pendientePrevio, pendiente, ab, re };
}

/** Valor principal de un indicador en un mes (usado para series y referencias). */
export function valorPrincipal(ind: Indicador, leer: Lector, anio: number, mes: number): number | null {
  if (ind.calculo === "saldo") return principalSaldo(ind, leer, anio, mes).principal;
  const pt = leer(ind.codigo, anio, mes);
  if (!pt) return null;
  return calcularBase(ind, pt.valores).principal;
}

export function evaluarSemaforo(valor: number | null, meta: Meta | null): Semaforo | null {
  if (!meta || !meta.activo || !isNum(valor)) return null;
  const m = Number(meta.meta);
  const tol = Number(meta.tolerancia);
  if (meta.operador === ">=") {
    if (valor >= m) return "verde";
    if (valor >= m - tol) return "amarillo";
    return "rojo";
  }
  if (valor <= m) return "verde";
  if (valor <= m + tol) return "amarillo";
  return "rojo";
}

function esFavorable(cambio: number | null, sentido: "mayor" | "menor") {
  if (cambio === null || cambio === 0) return null;
  return sentido === "mayor" ? cambio > 0 : cambio < 0;
}

export interface Contexto {
  /** indicadores por código (para referencias cruzadas) */
  porCodigo: Map<string, Indicador>;
  meta: Meta | null;
}

/** Calcula el resultado completo de un indicador para una empresa y mes. */
export function calcular(ind: Indicador, leer: Lector, anio: number, mes: number, ctx: Contexto): Resultado {
  const pt = leer(ind.codigo, anio, mes);
  const prev = mesAnterior(anio, mes);
  const ptPrev = leer(ind.codigo, prev.anio, prev.mes);

  const res: Resultado = {
    disponibilidad: "pendiente",
    estado: pt?.estado ?? null,
    principal: null,
    anterior: null,
    variacion: null,
    crecimiento: null,
    favorable: null,
    unidad: ind.unidad,
    extras: [],
    desglose: [],
    semaforo: null,
    meta: ctx.meta,
  };

  if (pt) {
    const faltan = camposFaltantes(ind, pt.valores);
    const algunos = ind.campos.some((c) => isNum(pt.valores[c.key]));
    res.disponibilidad = faltan.length === 0 ? "completo" : algunos ? "parcial" : "pendiente";
  }

  if (ind.calculo === "saldo") {
    const act = principalSaldo(ind, leer, anio, mes);
    const ant = principalSaldo(ind, leer, prev.anio, prev.mes);
    res.principal = act.principal;
    res.anterior = ant.principal;
    if (act.principal === null && isNum(act.ab) && isNum(act.re)) res.motivo = "Sin casos en el periodo";
    if (isNum(act.ab) && isNum(act.re)) {
      res.detalle = `${fmtN(act.re)} resueltos de ${fmtN((act.pendientePrevio ?? 0) + act.ab)}`;
      res.extras.push(
        { label: "Nuevos en el mes", valor: act.ab, unidad: "numero" },
        { label: "Resueltos (atenciones)", valor: act.re, unidad: "numero" },
        {
          label: "Saldo pendiente",
          valor: act.pendiente,
          unidad: "numero",
          variacion: ant.pendiente !== null ? variacion(act.pendiente, ant.pendiente) : null,
          favorable: ant.pendiente !== null ? esFavorable(variacion(act.pendiente, ant.pendiente), "menor") : null,
        },
      );
    }
  } else if (pt) {
    const base = calcularBase(ind, pt.valores);
    res.principal = base.principal;
    res.detalle = base.detalle;
    res.motivo = base.motivo;
    const basePrev = ptPrev ? calcularBase(ind, ptPrev.valores) : null;
    res.anterior = basePrev?.principal ?? null;
    res.desglose = base.desglose.map((d, i) => {
      const dp = basePrev?.desglose[i]?.valor ?? null;
      return {
        ...d,
        anterior: dp,
        variacion: variacion(d.valor, dp),
        crecimiento: d.unidad === "porcentaje" ? null : crecimiento(d.valor, dp),
      };
    });
  } else {
    const basePrev = ptPrev ? calcularBase(ind, ptPrev.valores) : null;
    res.anterior = basePrev?.principal ?? null;
  }

  res.variacion = variacion(res.principal, res.anterior);
  res.crecimiento = ind.unidad === "porcentaje" ? null : crecimiento(res.principal, res.anterior);
  res.favorable = ind.captura?.neutro ? null : esFavorable(res.variacion, ind.sentido);

  // Datos complementarios (campos «extra»)
  if (pt) {
    for (const c of ind.campos.filter((x) => x.extra)) {
      const val = isNum(pt.valores[c.key]) ? (pt.valores[c.key] as number) : null;
      const prevV = ptPrev && isNum(ptPrev.valores[c.key]) ? (ptPrev.valores[c.key] as number) : null;
      res.extras.push({
        label: c.label,
        valor: val,
        unidad: c.unidad === "soles" ? "soles" : c.unidad === "rating" ? "rating" : c.unidad === "posicion" ? "posicion" : "numero",
        variacion: variacion(val, prevV),
      });
    }
  }

  // Extras específicos
  if (ind.calculo === "rating" && pt && !ind.captura?.escala) {
    const pos = pt.valores.posicion;
    const posPrev = ptPrev?.valores.posicion;
    const total = pt.valores.total;
    const v = variacion(isNum(pos) ? pos : null, isNum(posPrev) ? posPrev : null);
    res.extras.push({
      label: "Posición en el ranking",
      valor: isNum(pos) ? pos : null,
      unidad: "posicion",
      texto: isNum(pos) ? `N.º ${pos}${isNum(total) ? ` de ${total}` : ""}` : undefined,
      variacion: v,
      favorable: esFavorable(v, "menor"),
    });
  }

  if (ind.acumulado_anual) {
    let acum = 0;
    let hay = false;
    for (let m = 1; m <= mes; m++) {
      const v = valorPrincipal(ind, leer, anio, m);
      if (isNum(v)) {
        acum += v;
        hay = true;
      }
    }
    res.extras.push({ label: `Acumulado ${anio}`, valor: hay ? acum : null, unidad: ind.unidad });
  }

  if (ind.referencia_codigo) {
    const ref = ctx.porCodigo.get(ind.referencia_codigo);
    if (ref) {
      const vRef = valorPrincipal(ref, leer, anio, mes);
      const pct = isNum(res.principal) && isNum(vRef) && vRef !== 0 ? (res.principal / vRef) * 100 : null;
      const vRefPrev = valorPrincipal(ref, leer, prev.anio, prev.mes);
      const pctPrev = isNum(res.anterior) && isNum(vRefPrev) && vRefPrev !== 0 ? (res.anterior / vRefPrev) * 100 : null;
      const v = variacion(pct, pctPrev);
      res.extras.push({
        label: `% ${ind.referencia_etiqueta ?? "sobre referencia"}`,
        valor: pct,
        unidad: "porcentaje",
        texto: pct === null ? (isNum(vRef) ? "No calculable" : `Falta ${ref.nombre.toLowerCase()}`) : undefined,
        variacion: v,
        favorable: esFavorable(v, ind.sentido),
      });
    }
  }

  res.semaforo = evaluarSemaforo(res.principal, ctx.meta);
  return res;
}

/** Serie mensual del valor principal. */
export function serie(ind: Indicador, leer: Lector, meses: { anio: number; mes: number }[]) {
  return meses.map((m) => ({ ...m, valor: valorPrincipal(ind, leer, m.anio, m.mes) }));
}

/** Selecciona la meta aplicable (específica de la empresa o general). */
export function metaPara(metas: Meta[], indicadorId: number, empresaId: number | null) {
  return (
    metas.find((m) => m.indicador_id === indicadorId && m.empresa_id === empresaId) ??
    metas.find((m) => m.indicador_id === indicadorId && m.empresa_id === null) ??
    null
  );
}
