/**
 * Registro diario (Ventas y Marketing).
 * Cada área registra cuando quiere; el mes se arma solo a partir de los
 * movimientos: se suman las ventas, se toma el último total del CRM,
 * se cuentan los convenios, etc. Así el resto del sistema (panel,
 * indicadores, % sobre ventas) sigue trabajando con valores mensuales.
 */
import { factorRatio } from "./kpi";
import { LAS_FLORES } from "./permisos";
import type { Area, Indicador, ItemLinea, ItemsCaptura, Movimiento, OpcionLista, Valores } from "./types";

/** Clave del total por red dentro de los valores: gastado_facebook, gastado_tiktok... */
export const claveRed = (base: string, red: string) => `${base}_${red}`;

/** Total de una línea: un monto suelto o la suma de sus montos por red. */
export function totalLinea(l: number | { montos: Record<string, number> }) {
  return typeof l === "number" ? l : Object.values(l.montos).reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
}

/** Plural simple en español: Venta → Ventas, Publicidad → Publicidades. */
export const plural = (x: string) => (/ión$/i.test(x) ? x.replace(/ión$/i, "iones") : /[aeiouáéó]$/i.test(x) ? `${x}s` : `${x}es`);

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

const dos = (n: number) => String(n).padStart(2, "0");

/** Último día del mes (AAAA-MM-DD). */
export const finDeMes = (anio: number, mes: number) => `${anio}-${dos(mes)}-${dos(new Date(Date.UTC(anio, mes, 0)).getUTCDate())}`;

/** Suma meses a una fecha; si el día no existe, usa el último del mes (31 ene. + 1 = 28 feb.). */
export function sumarMeses(fecha: string, n: number) {
  const { anio, mes, dia } = partesFecha(fecha);
  const t = anio * 12 + (mes - 1) + n;
  const a = Math.floor(t / 12);
  const m = (t % 12) + 1;
  return `${a}-${dos(m)}-${dos(Math.min(dia, partesFecha(finDeMes(a, m)).dia))}`;
}

/** Tiempo entre dos fechas en palabras: «3 meses y 12 días». */
export function tiempoEntre(desde: string, hasta: string) {
  let n = 0;
  while (sumarMeses(desde, n + 1) <= hasta) n++;
  const dias = Math.round((Date.parse(hasta) - Date.parse(sumarMeses(desde, n))) / 864e5);
  const a = Math.floor(n / 12);
  const m = n % 12;
  const partes = [a && `${a} ${a === 1 ? "año" : "años"}`, m && `${m} ${m === 1 ? "mes" : "meses"}`, dias && !a && `${dias} ${dias === 1 ? "día" : "días"}`].filter(Boolean);
  return partes.length ? partes.join(" y ") : "0 días";
}

/** Marca de la opción dentro de los valores: permite calcular sin leer el detalle. */
export const claveOpcion = (id: string) => `t_${id}`;

/** Cuenta de un tipo dentro de los valores (revisados_bpm). */
export const claveTipo = (key: string, tipo: string) => `${key}_${tipo}`;

/** Precio del producto dentro de los valores. */
export const clavePrecio = (id: string) => `p_${id}`;

/** Unidades de compra de los productos de Logística: singular y plural. */
export const UNIDADES_COMPRA: Record<string, [string, string]> = {
  saco: ["saco", "sacos"],
  kg: ["kg", "kg"],
  litro: ["litro", "litros"],
  balde: ["balde", "baldes"],
  bidon: ["bidón", "bidones"],
  galon: ["galón", "galones"],
  unidad: ["unidad", "unidades"],
  caja: ["caja", "cajas"],
  paquete: ["paquete", "paquetes"],
  pack: ["pack", "packs"],
  lata: ["lata", "latas"],
  botella: ["botella", "botellas"],
  bolsa: ["bolsa", "bolsas"],
  docena: ["docena", "docenas"],
};
/**
 * Unidad en que se anota el precio de un producto: la fijada en la lista o,
 * si no, la que se asume por el nombre (aceite → litro, huevo → unidad, lo demás → kg).
 */
export function unidadPrecio(o: { nombre: string; unidad?: string }): string {
  if (o.unidad && o.unidad in UNIDADES_COMPRA) return o.unidad;
  const n = o.nombre.toLowerCase();
  if (/aceite|leche|vinagre|agua|gaseosa|chicha|vino|cerveza|jugo/.test(n)) return "litro";
  if (/huevo|pollo entero|unidad/.test(n)) return "unidad";
  return "kg";
}

/** «3 sacos», «1 saco»; sin unidad, solo el número. */
export function nombreUnidad(unidad: string | undefined, cantidad = 2) {
  const u = unidad ? UNIDADES_COMPRA[unidad] : undefined;
  return u ? u[cantidad === 1 ? 0 : 1] : "";
}

/** Cantidad comprada del producto dentro de los valores. */
export const claveCantidad = (id: string) => `c_${id}`;

/**
 * Compras de Logística en el rango: cantidad, total y precio promedio ponderado
 * (S/ 26 × 20 + S/ 27 × 30 = S/ 26.60 por unidad, no S/ 26.50).
 */
export function comprasEn(it: ItemsCaptura, movs: Pick<Movimiento, "fecha" | "tipo" | "valores">[], desde: string, hasta: string) {
  const enRango = movs.filter((m) => m.tipo === "registro" && m.fecha >= desde && m.fecha <= hasta);
  return (it.opciones ?? [])
    .filter((o) => o.logistica)
    .map((o) => {
      let cantidad = 0;
      let total = 0;
      for (const m of enRango) {
        const p = m.valores[clavePrecio(o.id)];
        const c = m.valores[claveCantidad(o.id)];
        if (isNum(p) && isNum(c)) {
          cantidad += c;
          total += p * c;
        }
      }
      return { ...o, cantidad: Math.round(cantidad * 100) / 100, total: Math.round(total * 100) / 100, promedio: cantidad ? Math.round((total / cantidad) * 100) / 100 : null };
    });
}

/** Último precio de cada producto en el rango y el anterior a ese rango. */
export function preciosEn(it: ItemsCaptura, movs: Pick<Movimiento, "fecha" | "tipo" | "valores">[], desde: string, hasta: string) {
  const orden = movs.filter((m) => m.tipo === "registro" && m.fecha <= hasta).sort((a, b) => a.fecha.localeCompare(b.fecha));
  return (it.opciones ?? []).map((o) => {
    const k = clavePrecio(o.id);
    const con = orden.filter((m) => isNum(m.valores[k]));
    const dentro = con.filter((m) => m.fecha >= desde);
    const enRango = dentro.at(-1);
    // Se compara con el último precio anterior al rango; si no hay, con el primero del rango
    const antes = con.filter((m) => m.fecha < desde).at(-1) ?? (dentro.length > 1 ? dentro[0] : undefined);
    const precio = enRango ? enRango.valores[k]! : null;
    const previo = antes ? antes.valores[k]! : null;
    return { ...o, precio, fecha: enRango?.fecha ?? null, previo, fechaPrevio: antes?.fecha ?? null, dif: precio !== null && previo !== null ? Math.round((precio - previo) * 100) / 100 : null };
  });
}

/** El plan anual y los vencimientos se calculan con todo el historial, no solo con el mes. */
export const usaHistorial = (ind: Indicador) => Boolean(ind.captura?.items?.modo);

/** Opciones de la lista para un negocio: la suya propia o, si no tiene, la común (los almacenes cambian por negocio). */
const opcionesDe = (it: ItemsCaptura, empresaId: number) => it.listas?.[empresaId] ?? it.opciones?.filter((o) => !o.empresas || o.empresas.includes(empresaId));

/** Indicador con las opciones de ese negocio. */
export function paraEmpresa(ind: Indicador, empresaId: number): Indicador {
  const it = ind.captura?.items;
  if (!it?.listas && !it?.opciones?.some((o) => o.empresas)) return ind;
  return { ...ind, captura: { ...ind.captura!, items: { ...it, opciones: opcionesDe(it, empresaId), listas: undefined } } };
}

/** Quien lleva solo un negocio aparte (Hotel Umaru) edita su propia lista, no la de Las Flores. */
const listaAparte = (negocios: number[] | null) => negocios !== null && !negocios.includes(LAS_FLORES);

/** Lista que edita un usuario según sus negocios. */
export const listaEditable = (it: ItemsCaptura, negocios: number[] | null) => (listaAparte(negocios) ? opcionesDe(it, negocios![0]) : it.opciones) ?? [];

/**
 * Guarda la lista editada sin cambiar la de los demás negocios: el negocio aparte guarda la suya; si edita
 * Las Flores, los que aún usaban la común se quedan con la que tenían. Quien lleva todos los negocios edita la común.
 */
export function conListaEditada(it: ItemsCaptura, negocios: number[] | null, empresas: number[], nuevas: OpcionLista[]): ItemsCaptura {
  if (negocios === null) return { ...it, opciones: nuevas };
  if (listaAparte(negocios)) return { ...it, listas: { ...it.listas, ...Object.fromEntries(negocios.map((n) => [n, nuevas])) } };
  const ajenos = empresas.filter((e) => !negocios.includes(e));
  return { ...it, opciones: nuevas, listas: { ...Object.fromEntries(ajenos.map((e) => [e, opcionesDe(it, e) ?? []])), ...it.listas } };
}

/** Conteo: lo que hay menos lo que dice el Kardex (negativo = falta). */
export const difConteo = (kardex: number, stock: number) => Math.round((stock - kardex) * 100) / 100;

/** Filas de un registro cualitativo. */
export const itemsDe = (ind: Indicador, m: Pick<Movimiento, "lineas">): ItemLinea[] =>
  ind.captura?.items ? ((m.lineas ?? []) as unknown as ItemLinea[]) : [];

export type EstadoVencimiento = "vigente" | "por_vencer" | "vencido" | "sin_fecha";

/** Última renovación y próximo vencimiento de cada opción a una fecha dada. */
export function vencimientosA(it: ItemsCaptura, movs: Pick<Movimiento, "fecha" | "tipo" | "valores">[], hoy: string) {
  const aviso = new Date(Date.parse(hoy) + 30 * 864e5).toISOString().slice(0, 10);
  return (it.opciones ?? []).map((o) => {
    const fechas = movs.filter((m) => m.tipo === "registro" && m.fecha <= hoy && m.valores[claveOpcion(o.id)]).map((m) => m.fecha).sort();
    const ultima = fechas.at(-1) ?? null;
    const vence = ultima ? sumarMeses(ultima, o.meses ?? 12) : null;
    const estado: EstadoVencimiento = !vence ? "sin_fecha" : vence <= hoy ? "vencido" : vence <= aviso ? "por_vencer" : "vigente";
    return { ...o, fechas, ultima, vence, estado };
  });
}

/** Promedio de la escala (1 a 5) según cuántos clientes dieron cada nivel; null si nadie respondió. */
export function promedioEscala(escala: NonNullable<NonNullable<Indicador["captura"]>["escala"]>, v: Valores) {
  let n = 0;
  let puntos = 0;
  for (const x of escala.niveles) {
    const c = v[x.key];
    if (isNum(c)) {
      n += c;
      puntos += c * x.valor;
    }
  }
  return n > 0 ? Math.round((puntos / n) * 100) / 100 : null;
}

type MovAgregable = Pick<Movimiento, "fecha" | "tipo" | "valores" | "creado_en">;

/** Ordena por fecha y hora de registro (el último queda al final). */
const cronologico = (a: MovAgregable, b: MovAgregable) => (a.fecha === b.fecha ? a.creado_en.localeCompare(b.creado_en) : a.fecha.localeCompare(b.fecha));

/**
 * Valores de un día, un mes o cualquier rango a partir de sus movimientos.
 * «rango» hace falta para lo fijo por mes (inspecciones programadas) y para el
 * plan anual y los vencimientos, que reciben todo el historial.
 */
export function agregar(ind: Indicador, movs: MovAgregable[], rango?: { desde: string; hasta: string }): Valores | null {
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
  if (cap.items) {
    const it = cap.items;
    const sumar = (l: MovAgregable[], k: string) => l.reduce((s, m) => s + (isNum(m.valores[k]) ? m.valores[k]! : 0), 0);
    if (it.modo) {
      const hasta = rango?.hasta ?? orden[orden.length - 1].fecha;
      const desde = rango?.desde ?? `${hasta.slice(0, 7)}-01`;
      const ops = it.opciones ?? [];
      const previos = registros.filter((m) => m.fecha <= hasta);
      if (it.modo === "precios") {
        const pr = preciosEn(it, previos, desde, hasta);
        out[it.cuenta] = pr.filter((x) => x.precio !== null).length;
        out.subieron = pr.filter((x) => (x.dif ?? 0) > 0).length;
        out.bajaron = pr.filter((x) => (x.dif ?? 0) < 0).length;
      } else out[it.cuenta] =
        it.modo === "plan"
          ? ops.filter((o) => previos.some((m) => m.fecha.slice(0, 4) === hasta.slice(0, 4) && m.valores[claveOpcion(o.id)])).length
          : vencimientosA(it, previos, hasta).filter((x) => x.estado === "vigente" || x.estado === "por_vencer").length;
      if (it.total) out[it.total] = ops.length;
      const enRango = previos.filter((m) => m.fecha >= desde);
      if (it.estado) out[it.estado.key] = sumar(enRango, it.estado.key);
      if (it.numero && it.modo !== "precios") out[it.numero.key] = sumar(enRango, it.numero.key);
    } else {
      out[it.cuenta] = sumar(registros, it.cuenta);
      if (it.estado) out[it.estado.key] = sumar(registros, it.estado.key);
      if (it.numero) out[it.numero.key] = sumar(registros, it.numero.key);
      for (const t of it.textos ?? []) if (t.cuenta) out[t.cuenta] = sumar(registros, t.cuenta);
      for (const t of it.tipos ?? []) for (const k of [it.cuenta, ...(it.estado ? [it.estado.key] : [])]) out[claveTipo(k, t.key)] = sumar(registros, claveTipo(k, t.key));
    }
  }
  if (cap.fijo) {
    // Lo programado cuenta desde el mes del primer registro: antes no se hacía el seguimiento
    // (en la vista anual, 4 inspecciones × 12 meses daría un % falso si se empezó en octubre)
    const primero = registros[0]?.fecha ?? orden[0].fecha;
    const a = partesFecha(rango?.desde && rango.desde > primero ? rango.desde : primero);
    const b = partesFecha(rango?.hasta ?? orden[0].fecha);
    out[cap.fijo.key] = cap.fijo.valor * (cap.fijo.porOpcion ? (cap.items?.opciones?.length ?? 1) : 1) * Math.max(1, b.anio * 12 + b.mes - (a.anio * 12 + a.mes) + 1);
  }
  if (cap.conteo) out[cap.conteo] = registros.length;
  for (const c of cap.campos ?? []) {
    const nums = registros.map((m) => m.valores[c.key]).filter(isNum);
    out[c.key] = nums.length === 0 ? null : c.agrega === "suma" ? nums.reduce((a, b) => a + b, 0) : nums[nums.length - 1];
  }
  if (cap.escala) out[cap.escala.key] = promedioEscala(cap.escala, out);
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
  // Plan anual y vencimientos: cada mes se calcula con todo su historial, aunque ese mes no tenga registros
  const historial = new Map<string, MovMes[]>();
  for (const m of movs) {
    const i = porId.get(m.indicador_id);
    if (i && usaHistorial(i)) {
      const k = `${m.empresa_id}|${m.indicador_id}`;
      const g = historial.get(k);
      if (g) g.push(m);
      else historial.set(k, [m]);
      continue;
    }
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
    const v = agregar(paraEmpresa(ind, g[0].empresa_id), g, { desde: g[0].fecha, hasta: g[0].fecha });
    if (v) out.set(k, v);
  }
  const hoy = hoyLima();
  const fin = partesFecha(hoy);
  for (const [k, g] of historial) {
    const ind = paraEmpresa(porId.get(g[0].indicador_id)!, g[0].empresa_id);
    let { anio, mes } = partesFecha([...g].sort(cronologico)[0].fecha);
    while (anio * 12 + mes <= fin.anio * 12 + fin.mes) {
      const cierre = finDeMes(anio, mes);
      const v = agregar(ind, g, { desde: `${cierre.slice(0, 7)}-01`, hasta: cierre < hoy ? cierre : hoy });
      if (v) out.set(`${k}|${anio}|${mes}`, v);
      if (++mes > 12) {
        mes = 1;
        anio++;
      }
    }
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
      return isNum(n) && isNum(d) && d > 0 ? (n / d) * factorRatio(ind) : null;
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
