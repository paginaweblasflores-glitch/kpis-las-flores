"use server";

import { updateTag } from "next/cache";
import { requerirUsuario } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { obtenerCatalogo } from "@/lib/data";
import { puedeRegistrar } from "@/lib/permisos";
import { UNIDADES_COMPRA, claveCantidad, claveOpcion, clavePrecio, claveRed, claveTipo, difConteo, esDiaria, hoyLima, paraEmpresa, promedioEscala, semanaDe, totalLinea } from "@/lib/diario";
import { MAX_EVIDENCIAS, esEvidenciaValida, partirEvidencias } from "@/lib/evidencia";
import type { Captura, ItemLinea, LineaDetalle, Movimiento, OpcionLista, Valores } from "@/lib/types";

export interface EntradaMovimiento {
  /** Para corregir un registro de hoy */
  id?: string;
  indicadorId: number;
  empresaId: number;
  fecha: string;
  /** Indicadores por periodo (LlamaFood): último día del periodo */
  fechaHasta?: string;
  tipo: "registro" | "presupuesto";
  /** Montos sueltos (ventas) o publicidades con título y monto por red */
  lineas?: (number | { titulo: string; montos: Record<string, number | null> })[];
  /** Registros cualitativos: texto u opción de la lista, con su Sí/No y su cantidad */
  items?: { tipo?: string; evidencia?: string[]; opcion?: string; titulo?: string; ok?: boolean | null; numero?: number | null; cantidad?: number | null; registrado?: string; textos?: Record<string, string>; tabla?: { id: string; kardex: number | null; stock: number | null }[] }[];
  valores?: Valores;
  detalle?: string;
  evidencia?: string[];
}

export type RespuestaMovimiento = { ok: true; movimiento: Movimiento; mensaje: string } | { ok: false; error: string };

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const COLUMNAS = "id, empresa_id, area_id, indicador_id, fecha, fecha_hasta, tipo, valores, lineas, detalle, evidencia, creado_por, creado_en";
const fechaTexto = (f: string) => f.split("-").reverse().join("/");

/**
 * Periodo de prueba (dic. 2026 – feb. 2027): los registros se pueden corregir o borrar
 * en cualquier momento. Luego se volverá a limitar la edición (p. ej. solo el mismo día).
 */

async function contexto(indicadorId: number, empresaId: number) {
  const u = await requerirUsuario();
  const cat = await obtenerCatalogo();
  const ind = cat.indicadores.find((i) => i.id === indicadorId);
  const area = ind ? cat.areas.find((a) => a.id === ind.area_id) : undefined;
  const empresa = cat.empresas.find((e) => e.id === empresaId);
  if (!ind || !ind.captura || !area || !esDiaria(area) || !empresa) return { error: "Indicador no válido." } as const;
  if (!puedeRegistrar(u, ind.area_id)) return { error: "Solo puedes registrar datos de tu área." } as const;
  const propio = paraEmpresa(ind, empresa.id);
  return { u, ind: propio, area, empresa, cap: propio.captura! } as const;
}

export async function guardarMovimiento(e: EntradaMovimiento): Promise<RespuestaMovimiento> {
  const c = await contexto(e.indicadorId, e.empresaId);
  if ("error" in c) return { ok: false, error: c.error! };
  const { u, ind, cap } = c;

  const hoy = hoyLima();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.fecha) || e.fecha > hoy || e.fecha < "2020-01-01") {
    return { ok: false, error: "La fecha no es válida (no puede ser futura)." };
  }

  // Periodo elegido (LlamaFood): desde «fecha» hasta «fechaHasta»
  const porRango = cap.frecuencia === "rango" && e.tipo === "registro";
  let fechaHasta: string | null = null;
  if (porRango) {
    fechaHasta = e.fechaHasta ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaHasta) || fechaHasta > hoy) return { ok: false, error: "Elige la fecha final del periodo (no puede ser futura)." };
    if (fechaHasta < e.fecha) return { ok: false, error: "La fecha final no puede ser anterior a la inicial." };
    if ((Date.parse(fechaHasta) - Date.parse(e.fecha)) / 864e5 > 92) return { ok: false, error: "El periodo no puede pasar de 3 meses." };
  }

  const valores: Valores = {};
  let lineas: (number | LineaDetalle | ItemLinea)[] | null = null;
  let detalle: string | null = null;

  if (e.tipo === "presupuesto") {
    if (!cap.presupuesto) return { ok: false, error: "Este indicador no tiene presupuesto." };
    const p = e.valores?.[cap.presupuesto.key];
    if (!isNum(p) || p < 0) return { ok: false, error: "Escribe el presupuesto del mes." };
    valores[cap.presupuesto.key] = p;
  } else {
    if (cap.lineas) {
      const nombre = cap.lineas.label.toLowerCase();
      const r2 = (x: number) => Math.round(x * 100) / 100;
      if (cap.lineas.redes?.length || cap.lineas.titulo) {
        // Publicidad: título y monto por red (una, dos o todas)
        const redes = cap.lineas.redes ?? [];
        const l: LineaDetalle[] = [];
        for (const [i, x] of (e.lineas ?? []).entries()) {
          if (typeof x === "number") continue;
          const titulo = (x.titulo ?? "").trim().slice(0, 120);
          const montos: Record<string, number> = {};
          for (const red of redes) {
            const v = x.montos?.[red.key];
            if (v === null || v === undefined) continue;
            if (!isNum(v) || v < 0) return { ok: false, error: `${cap.lineas.label} ${i + 1}: el monto de ${red.label} no es válido.` };
            if (v > 0) montos[red.key] = r2(v);
          }
          if (!titulo && Object.keys(montos).length === 0) continue; // fila vacía
          if (cap.lineas.titulo && !titulo) return { ok: false, error: `${cap.lineas.label} ${i + 1}: falta ${cap.lineas.titulo.label.toLowerCase()}.` };
          if (Object.keys(montos).length === 0) return { ok: false, error: `${cap.lineas.label} ${i + 1}: escribe el monto de al menos una red.` };
          l.push({ titulo, montos });
        }
        if (l.length === 0) return { ok: false, error: `Registra al menos una ${nombre}.` };
        if (l.length > 30) return { ok: false, error: `Máximo 30 ${nombre}s por registro.` };
        lineas = l;
        valores[cap.lineas.key] = r2(l.reduce((s, x) => s + totalLinea(x), 0));
        for (const red of redes) valores[claveRed(cap.lineas.key, red.key)] = r2(l.reduce((s, x) => s + (x.montos[red.key] ?? 0), 0));
      } else {
        const l = (e.lineas ?? []).filter(isNum);
        if (l.length === 0) return { ok: false, error: `Escribe al menos un monto de ${nombre}.` };
        if (l.some((x) => x <= 0)) return { ok: false, error: "Cada monto debe ser mayor que cero." };
        if (l.length > 30) return { ok: false, error: "Máximo 30 montos por registro." };
        const nums = l.map(r2);
        lineas = nums;
        valores[cap.lineas.key] = r2(nums.reduce((a, b) => a + b, 0));
      }
    }
    if (cap.items) {
      const it = cap.items;
      const l: ItemLinea[] = [];
      // Fecha y hora las pone el servidor; al editar se conservan las que ya tenía cada fila
      const sellos = new Set<string>();
      // Productos retirados de la tabla: se conservan en el registro que ya los tenía
      const productos = new Map((it.tabla ?? []).map((p) => [p.id, p.nombre]));
      if ((it.sello || it.tabla) && e.id) {
        const { data: antes } = await db().from("movimientos").select("lineas").eq("id", e.id).eq("indicador_id", ind.id).maybeSingle();
        for (const x of (antes?.lineas ?? []) as ItemLinea[]) {
          if (x.registrado) sellos.add(x.registrado);
          for (const t of x.tabla ?? []) if (!productos.has(t.id)) productos.set(t.id, t.nombre);
        }
      }
      for (const [i, x] of (e.items ?? []).entries()) {
        const nombre = `${it.label} ${i + 1}`;
        // Lista fija de una sola opción (un solo almacén): no se elige, se pone sola si la fila tiene algo
        const unica = it.lista === "fija" && it.opciones?.length === 1 ? it.opciones[0] : undefined;
        const algo = Boolean(x.evidencia?.length) || Object.values(x.textos ?? {}).some((v) => v.trim());
        if (unica && !x.opcion && algo) x.opcion = unica.id;
        const opcion = it.opciones?.find((o) => o.id === x.opcion);
        const tabla: NonNullable<ItemLinea["tabla"]> = [];
        for (const t of it.tabla ? (x.tabla ?? []) : []) {
          if (t.kardex == null && t.stock == null) continue;
          const producto = productos.get(t.id);
          if (!producto) return { ok: false, error: `${nombre}: un producto ya no está en la lista. Recarga la página.` };
          if (tabla.some((y) => y.id === t.id)) return { ok: false, error: `${nombre}: «${producto}» está repetido.` };
          if (!isNum(t.kardex) || t.kardex < 0) return { ok: false, error: `${nombre}: escribe el Kardex de «${producto}».` };
          if (!isNum(t.stock) || t.stock < 0) return { ok: false, error: `${nombre}: escribe el stock actual de «${producto}».` };
          tabla.push({ id: t.id, nombre: producto, kardex: t.kardex, stock: t.stock });
        }
        const orden = [...productos.keys()];
        tabla.sort((a, b) => orden.indexOf(a.id) - orden.indexOf(b.id));
        const conDif = tabla.filter((t) => difConteo(t.kardex, t.stock) !== 0).length;
        // Una opción retirada de la lista se conserva en los registros que ya la tenían
        const titulo = it.tabla ? (tabla.length ? `${tabla.length} ${tabla.length === 1 ? "producto" : "productos"}, ${conDif || "ninguno"} con diferencia` : "") : (opcion?.nombre ?? x.titulo ?? "").trim().slice(0, it.titulo.largo ? 2000 : 160);
        const textosLlenos = Object.values(x.textos ?? {}).some((v) => v.trim());
        if (!titulo && !(it.tabla && textosLlenos) && x.ok == null && x.numero == null && !x.tipo && !(it.evidencia && x.evidencia?.length)) continue; // fila vacía
        if (it.tipos && !it.tipos.some((t) => t.key === x.tipo)) return { ok: false, error: `${nombre}: elige ${it.tipos.map((t) => t.label).join(" o ")}.` };
        const propias = it.evidencia ? (x.evidencia ?? []).map((y) => y.trim()).filter(Boolean) : [];
        if (propias.length > MAX_EVIDENCIAS) return { ok: false, error: `${nombre}: máximo ${MAX_EVIDENCIAS} evidencias.` };
        if (propias.some((y) => !esEvidenciaValida(y, ind.area_id))) return { ok: false, error: `${nombre}: la evidencia debe ser un archivo cargado o un enlace que empiece con https://.` };
        if (!titulo) return { ok: false, error: it.tabla ? `${nombre}: llena al menos un producto.` : `${nombre}: falta ${it.titulo.label.toLowerCase()}.` };
        if (it.opciones && !opcion && !/^[a-z0-9]{1,12}$/.test(x.opcion ?? "")) return { ok: false, error: `${nombre}: elige una opción de la lista.` };
        if (it.estado && typeof x.ok !== "boolean") return { ok: false, error: `${nombre}: responde «${it.estado.label}».` };
        if (it.numero?.unidad === "soles") {
          if (!isNum(x.numero) || x.numero <= 0) return { ok: false, error: `${nombre}: escribe ${it.numero.label.toLowerCase()}.` };
          if (l.some((y) => y.opcion === x.opcion)) return { ok: false, error: `«${titulo}» está repetido.` };
          if (it.modo === "precios" && opcion?.logistica && !opcion.unidad) return { ok: false, error: `${titulo}: elige primero su unidad (saco, litro, caja…).` };
          if (it.modo === "precios" && opcion?.logistica && (!isNum(x.cantidad) || x.cantidad <= 0)) return { ok: false, error: `${titulo}: escribe la cantidad comprada.` };
        } else if (it.numero && (!isNum(x.numero) || x.numero < 0 || !Number.isInteger(x.numero))) return { ok: false, error: `${nombre}: escribe ${it.numero.label.toLowerCase()} (número entero).` };
        if (it.evidencia && cap.evidencia === "obligatoria" && propias.length === 0) return { ok: false, error: it.archivo ? `${nombre}: sube el archivo de ${it.archivo.toLowerCase()}.` : `${nombre}: adjunta su evidencia.` };
        const textos: Record<string, string> = {};
        for (const t of it.textos ?? []) {
          const v = (x.textos?.[t.key] ?? "").trim().slice(0, 2000);
          if (!v && !t.opcional) return { ok: false, error: `${nombre}: falta ${t.label.toLowerCase()}.` };
          if (v) textos[t.key] = v;
        }
        l.push({
          ...(it.tipos ? { tipo: x.tipo } : {}),
          ...(it.opciones ? { opcion: x.opcion } : {}),
          titulo,
          ...(it.estado ? { ok: x.ok === true } : {}),
          ...(it.numero ? { numero: it.numero.unidad === "soles" ? Math.round(x.numero! * 100) / 100 : x.numero! } : {}),
          ...(it.modo === "precios" && opcion?.logistica ? { cantidad: Math.round(x.cantidad! * 100) / 100 } : {}),
          ...(it.sello ? { registrado: x.registrado && sellos.has(x.registrado) ? x.registrado : new Date().toISOString() } : {}),
          ...(it.textos ? { textos } : {}),
          ...(it.tabla ? { tabla } : {}),
          ...(it.evidencia ? { evidencia: propias } : {}),
        });
      }
      if (l.length === 0) return { ok: false, error: `Registra al menos: ${it.label.toLowerCase()}.` };
      if (l.length > (it.modo === "precios" ? 100 : 30)) return { ok: false, error: "Demasiadas filas en un registro." };
      lineas = l;
      valores[it.cuenta] = l.length;
      if (it.estado) valores[it.estado.key] = l.filter((x) => x.ok).length;
      for (const t of it.textos ?? []) if (t.cuenta) valores[t.cuenta] = l.filter((x) => x.textos?.[t.key]).length;
      for (const t of it.tipos ?? []) {
        const suyas = l.filter((x) => x.tipo === t.key);
        valores[claveTipo(it.cuenta, t.key)] = suyas.length;
        if (it.estado) valores[claveTipo(it.estado.key, t.key)] = suyas.filter((x) => x.ok).length;
      }
      if (it.modo === "precios")
        for (const x of l) {
          if (!x.opcion) continue;
          valores[clavePrecio(x.opcion)] = x.numero!;
          if (x.cantidad != null) valores[claveCantidad(x.opcion)] = x.cantidad;
        }
      if (it.numero && it.modo !== "precios") valores[it.numero.key] = l.reduce((s, x) => s + (x.numero ?? 0), 0);
      if (it.modo && it.modo !== "precios") for (const x of l) if (x.opcion && x.ok !== false) valores[claveOpcion(x.opcion)] = 1;
    }
    for (const campo of cap.campos ?? []) {
      const v = e.valores?.[campo.key];
      if (!isNum(v)) {
        if (!campo.opcional) return { ok: false, error: `Falta: ${campo.label}.` };
        continue;
      }
      if (v < 0) return { ok: false, error: `${campo.label}: no puede ser negativo.` };
      if (campo.unidad === "rating" && v > 5) return { ok: false, error: `${campo.label}: debe estar entre 0 y 5.` };
      if ((campo.unidad === "numero" || campo.unidad === "posicion") && !Number.isInteger(v)) {
        return { ok: false, error: `${campo.label}: debe ser un número entero.` };
      }
      if (campo.unidad === "posicion" && v < 1) return { ok: false, error: `${campo.label}: debe ser 1 o más.` };
      valores[campo.key] = v;
    }
    if (cap.escala) {
      const p = promedioEscala(cap.escala, valores);
      if (p !== null) valores[cap.escala.key] = p;
    }
    // Lo logrado no puede superar al total (realizadas ≤ programadas, conformes ≤ revisados...)
    if (ind.calculo === "ratio" && !ind.permite_exceso) {
      const num = ind.campos.find((x) => x.rol === "num");
      const den = ind.campos.find((x) => x.rol === "den");
      const n = num ? valores[num.key] : null;
      const d = den ? valores[den.key] : null;
      if (num && den && isNum(n) && isNum(d) && n > d) return { ok: false, error: `${num.label} no puede ser mayor que ${den.label.toLowerCase()}.` };
    }
    if (cap.campos?.length && Object.keys(valores).length === 0 && !cap.lineas) {
      return { ok: false, error: "Completa al menos un dato." };
    }
    if (cap.texto) {
      detalle = (e.detalle ?? "").trim().slice(0, 200);
      if (!detalle) return { ok: false, error: `Falta: ${cap.texto.label}.` };
    }
  }

  // Con evidencia por fila, el registro guarda la de todas (para firmarlas y no borrarlas)
  const porFila = e.tipo === "registro" && cap.items?.evidencia;
  const evidencia = porFila ? [...new Set(((lineas ?? []) as ItemLinea[]).flatMap((x) => x.evidencia ?? []))] : (e.evidencia ?? []).map((x) => x.trim()).filter(Boolean);
  if (!porFila && evidencia.length > MAX_EVIDENCIAS) return { ok: false, error: `Máximo ${MAX_EVIDENCIAS} evidencias por registro.` };
  if (evidencia.some((x) => !esEvidenciaValida(x, ind.area_id))) {
    return { ok: false, error: "Cada evidencia debe ser un archivo cargado o un enlace que empiece con https://." };
  }
  if (e.tipo === "registro" && cap.evidencia === "obligatoria" && evidencia.length === 0) {
    return { ok: false, error: "Adjunta la evidencia (foto, PDF o enlace)." };
  }

  const fila = {
    empresa_id: c.empresa.id,
    area_id: ind.area_id,
    indicador_id: ind.id,
    fecha: e.fecha,
    tipo: e.tipo,
    valores,
    lineas,
    detalle,
    evidencia: evidencia.length ? evidencia.join("\n") : null,
    ...(porRango ? { fecha_hasta: fechaHasta } : {}),
  };

  const s = db();
  let guardado: Movimiento | null = null;

  // Un solo registro por día (y un solo presupuesto por mes): si ya existe, se actualiza
  let id = e.id;

  // Periodos: no pueden cruzarse con otro registro del mismo indicador y negocio
  if (porRango && fechaHasta) {
    let q = s
      .from("movimientos")
      .select("id, fecha, fecha_hasta")
      .eq("empresa_id", c.empresa.id)
      .eq("indicador_id", ind.id)
      .eq("tipo", "registro")
      .lte("fecha", fechaHasta)
      .or(`fecha_hasta.gte.${e.fecha},and(fecha_hasta.is.null,fecha.gte.${e.fecha})`);
    if (id) q = q.neq("id", id);
    const { data: cruce, error: errCruce } = await q.limit(1);
    if (errCruce) return { ok: false, error: /fecha_hasta/.test(errCruce.message) ? "Falta ejecutar database/13_periodo_llamafood.sql." : "No se pudo revisar el periodo." };
    if (cruce?.length) {
      const x = cruce[0];
      return { ok: false, error: `Ya hay un registro del ${fechaTexto(x.fecha)} al ${fechaTexto(x.fecha_hasta ?? x.fecha)} que se cruza con este periodo.` };
    }
  }

  if (!id && !porRango) {
    let q = s.from("movimientos").select("id, fecha").eq("empresa_id", c.empresa.id).eq("indicador_id", ind.id).eq("tipo", e.tipo);
    if (e.tipo === "presupuesto") q = q.gte("fecha", `${e.fecha.slice(0, 7)}-01`).lte("fecha", `${e.fecha.slice(0, 7)}-31`);
    else if (cap.frecuencia === "semanal") {
      // Semanal (LlamaFood): un registro por semana, de lunes a domingo
      const sem = semanaDe(e.fecha);
      q = q.gte("fecha", sem.lunes).lte("fecha", sem.domingo);
    } else q = q.eq("fecha", e.fecha);
    const { data: previo } = await q.order("creado_en", { ascending: false }).limit(1).maybeSingle();
    id = previo?.id;
    // Se actualiza el registro existente sin cambiar su fecha original (p. ej. la semana de LlamaFood)
    if (previo?.fecha) fila.fecha = previo.fecha;
  }

  // Lista única al mes (Conteo 1…4): cada opción una sola vez en el mes
  const unica = cap.items?.unicaAlMes ? cap.items : null;
  if (unica && lineas?.length) {
    const mes = String(fila.fecha).slice(0, 7);
    let q = s.from("movimientos").select("lineas").eq("empresa_id", c.empresa.id).eq("indicador_id", ind.id).gte("fecha", `${mes}-01`).lte("fecha", `${mes}-31`);
    if (id) q = q.neq("id", id);
    const { data: otros } = await q;
    const usadas = new Set((otros ?? []).flatMap((m) => ((m.lineas ?? []) as ItemLinea[]).map((x) => x.opcion)));
    const repetida = (lineas as ItemLinea[]).find((x, i, l) => x.opcion && (usadas.has(x.opcion) || l.findIndex((y) => y.opcion === x.opcion) !== i));
    if (repetida) return { ok: false, error: `«${repetida.titulo}» ya está registrado este mes. Elige otro.` };
  }

  if (id) {
    const { data: actual } = await s.from("movimientos").select("id, area_id, empresa_id, indicador_id").eq("id", id).maybeSingle();
    if (!actual || actual.area_id !== ind.area_id || actual.empresa_id !== c.empresa.id || actual.indicador_id !== ind.id) {
      return { ok: false, error: "El registro no existe." };
    }
    const { data, error } = await s
      .from("movimientos")
      .update({ ...fila, actualizado_en: new Date().toISOString() })
      .eq("id", id)
      .select(COLUMNAS)
      .single();
    if (error) return { ok: false, error: "No se pudo guardar. Inténtalo nuevamente." };
    guardado = data as Movimiento;
  } else {
    const { data, error } = await s
      .from("movimientos")
      .insert({ ...fila, creado_por: u.id })
      .select(COLUMNAS)
      .single();
    if (error) {
      return {
        ok: false,
        error: /movimientos/.test(error.message) ? "Falta ejecutar database/10_registro_diario.sql." : "No se pudo guardar. Inténtalo nuevamente.",
      };
    }
    guardado = data as Movimiento;
  }

  await s.from("auditoria").insert({
    usuario_id: u.id,
    accion: id ? "registro corregido" : "registro diario",
    detalle: { indicador: ind.nombre, empresa: c.empresa.nombre, fecha: e.fecha, tipo: e.tipo, valores, lineas, detalle },
  });
  // La pantalla de registro actualiza su lista sola; solo se renueva lo que leen Panel e Indicadores
  updateTag("datos-kpis");

  return { ok: true, movimiento: guardado, mensaje: id ? "Cambios guardados" : "Guardado" };
}

/** Guarda el precio de un solo producto; se suma a los que ya se anotaron ese día. */
export async function guardarPrecio(e: { indicadorId: number; empresaId: number; fecha: string; opcion: string; precio: number | null; cantidad?: number | null; evidencia: string[] }): Promise<RespuestaMovimiento> {
  const c = await contexto(e.indicadorId, e.empresaId);
  if ("error" in c) return { ok: false, error: c.error! };
  if (c.cap.items?.modo !== "precios" || !c.cap.items.opciones?.some((o) => o.id === e.opcion)) return { ok: false, error: "Ese producto ya no está en la lista." };
  const { data: dia, error } = await db()
    .from("movimientos")
    .select("id, lineas, evidencia")
    .eq("empresa_id", e.empresaId)
    .eq("indicador_id", e.indicadorId)
    .eq("tipo", "registro")
    .eq("fecha", e.fecha)
    .order("creado_en", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { ok: false, error: "No se pudo guardar. Inténtalo nuevamente." };
  const otros = ((dia?.lineas ?? []) as ItemLinea[]).filter((x) => x.opcion !== e.opcion);
  const r = await guardarMovimiento({
    id: dia?.id,
    indicadorId: e.indicadorId,
    empresaId: e.empresaId,
    fecha: e.fecha,
    tipo: "registro",
    items: [...otros.map((x) => ({ opcion: x.opcion, titulo: x.titulo, numero: x.numero, cantidad: x.cantidad })), { opcion: e.opcion, numero: e.precio, cantidad: e.cantidad }],
    evidencia: [...new Set([...partirEvidencias(dia?.evidencia ?? null), ...e.evidencia])],
  });
  return r.ok ? { ...r, mensaje: "Guardado" } : r;
}

export async function eliminarMovimiento(id: string): Promise<{ ok: boolean; error?: string }> {
  const u = await requerirUsuario();
  const s = db();
  const { data: actual } = await s.from("movimientos").select(COLUMNAS).eq("id", id).maybeSingle();
  if (!actual || !puedeRegistrar(u, actual.area_id)) return { ok: false, error: "El registro no existe." };
  const { error } = await s.from("movimientos").delete().eq("id", id);
  if (error) return { ok: false, error: "No se pudo borrar." };
  const cat = await obtenerCatalogo();
  await s.from("auditoria").insert({
    usuario_id: u.id,
    accion: "registro borrado",
    detalle: {
      indicador: cat.indicadores.find((i) => i.id === actual.indicador_id)?.nombre,
      empresa: cat.empresas.find((x) => x.id === actual.empresa_id)?.nombre,
      fecha: actual.fecha, valores: actual.valores, lineas: actual.lineas, detalle: actual.detalle },
  });
  // La pantalla de registro actualiza su lista sola; solo se renueva lo que leen Panel e Indicadores
  updateTag("datos-kpis");
  return { ok: true };
}

/**
 * El área edita su lista (manuales, plan de capacitaciones, certificados, productos). Vale para los tres negocios.
 * «vistas» son las opciones que tenía en pantalla: lo que otra persona agregó después se conserva.
 */
export async function guardarOpciones(indicadorId: number, opciones: { id?: string; nombre: string; meses?: number | null; logistica?: boolean; unidad?: string | null }[], vistas: string[]): Promise<{ ok: boolean; error?: string }> {
  const u = await requerirUsuario();
  const s = db();
  // Se lee de la base (no del catálogo en caché) para no pisar un cambio reciente
  const { data: ind } = await s.from("indicadores").select("id, area_id, nombre, captura").eq("id", indicadorId).maybeSingle();
  const cap = ind?.captura as Captura | null | undefined;
  if (!ind || !cap?.items?.opciones) return { ok: false, error: "Este indicador no tiene lista." };
  if (!puedeRegistrar(u, ind.area_id)) return { ok: false, error: "Solo puedes editar la lista de tu área." };

  if (cap.items.lista === "fija") return { ok: false, error: "Esta lista la define Sistemas." };
  const conMeses = cap.items.modo === "vencimientos";
  const agregadas = cap.items.opciones.filter((o) => !vistas.includes(o.id) && !opciones.some((n) => n.id === o.id));
  const nuevas: OpcionLista[] = [];
  for (const o of [...opciones, ...agregadas]) {
    const nombre = (o.nombre ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
    if (!nombre) continue;
    if (nuevas.some((x) => x.nombre.toLowerCase() === nombre.toLowerCase())) return { ok: false, error: `«${nombre}» está repetido.` };
    if (conMeses && (!isNum(o.meses) || !Number.isInteger(o.meses) || o.meses < 1 || o.meses > 120)) return { ok: false, error: `«${nombre}»: indica cada cuántos meses se renueva.` };
    // El id se conserva al cambiar el nombre, así no se pierde el historial
    const id = cap.items.opciones.some((x) => x.id === o.id) ? o.id! : crypto.randomUUID().replace(/-/g, "").slice(0, 8);
    const logistica = cap.items.modo === "precios" && o.logistica;
    // La unidad la elige el área la primera vez que registra el producto (o aquí, en la lista)
    if (logistica && o.unidad && !(o.unidad in UNIDADES_COMPRA)) return { ok: false, error: `«${nombre}»: unidad no válida.` };
    nuevas.push({ id, nombre, ...(conMeses ? { meses: o.meses! } : {}), ...(logistica ? { logistica: true, ...(o.unidad ? { unidad: o.unidad } : {}) } : {}) });
  }
  if (nuevas.length > 100) return { ok: false, error: "Máximo 100 opciones." };

  const { error } = await s.from("indicadores").update({ captura: { ...cap, items: { ...cap.items, opciones: nuevas } } }).eq("id", ind.id);
  if (error) return { ok: false, error: "No se pudo guardar la lista." };
  await s.from("auditoria").insert({ usuario_id: u.id, accion: "usuario", detalle: { evento: `lista de ${ind.nombre} (${nuevas.length})`, antes: cap.items.opciones.map((o) => o.nombre).join(", "), usuario: u.usuario } });
  updateTag("catalogo-kpis");
  updateTag("datos-kpis");
  return { ok: true };
}

/** Cambia el nombre de una opción de la lista o la elimina (nombre = null), sin tocar las demás. */
/** Unidad de compra de un producto de Logística: se elige una vez y con ella se trabaja siempre. */
export async function fijarUnidad(indicadorId: number, id: string, unidad: string): Promise<{ ok: boolean; error?: string }> {
  if (!(unidad in UNIDADES_COMPRA)) return { ok: false, error: "Unidad no válida." };
  const { data: ind } = await db().from("indicadores").select("captura").eq("id", indicadorId).maybeSingle();
  const ops = (ind?.captura as Captura | null | undefined)?.items?.opciones ?? [];
  const o = ops.find((x) => x.id === id);
  if (!o?.logistica) return { ok: false, error: "Ese producto ya no está en la lista." };
  if (o.unidad) return { ok: true }; // ya estaba elegida
  return guardarOpciones(indicadorId, ops.map((x) => (x.id === id ? { ...x, unidad } : x)), ops.map((x) => x.id));
}

export async function editarOpcion(indicadorId: number, id: string, nombre: string | null): Promise<{ ok: boolean; error?: string }> {
  const { data: ind } = await db().from("indicadores").select("captura").eq("id", indicadorId).maybeSingle();
  const ops = (ind?.captura as Captura | null | undefined)?.items?.opciones ?? [];
  if (!ops.some((o) => o.id === id)) return nombre === null ? { ok: true } : { ok: false, error: "Ese producto ya no está en la lista." };
  const lista = nombre === null ? ops.filter((o) => o.id !== id) : ops.map((o) => (o.id === id ? { ...o, nombre } : o));
  return guardarOpciones(indicadorId, lista, ops.map((o) => o.id));
}
