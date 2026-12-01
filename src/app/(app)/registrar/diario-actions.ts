"use server";

import { updateTag } from "next/cache";
import { requerirUsuario } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { obtenerCatalogo } from "@/lib/data";
import { puedeRegistrar } from "@/lib/permisos";
import { esDiaria, hoyLima } from "@/lib/diario";
import { MAX_EVIDENCIAS, esEvidenciaValida } from "@/lib/evidencia";
import type { Movimiento, Valores } from "@/lib/types";

export interface EntradaMovimiento {
  /** Para corregir un registro de hoy */
  id?: string;
  indicadorId: number;
  empresaId: number;
  fecha: string;
  tipo: "registro" | "presupuesto";
  lineas?: number[];
  valores?: Valores;
  detalle?: string;
  evidencia?: string[];
}

export type RespuestaMovimiento = { ok: true; movimiento: Movimiento; mensaje: string } | { ok: false; error: string };

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const COLUMNAS = "id, empresa_id, area_id, indicador_id, fecha, tipo, valores, lineas, detalle, evidencia, creado_por, creado_en";

/** Un registro se puede corregir o borrar solo el mismo día en que se hizo. */
const diaDeCreacion = (creadoEn: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(creadoEn));

async function contexto(indicadorId: number, empresaId: number) {
  const u = await requerirUsuario();
  const cat = await obtenerCatalogo();
  const ind = cat.indicadores.find((i) => i.id === indicadorId);
  const area = ind ? cat.areas.find((a) => a.id === ind.area_id) : undefined;
  const empresa = cat.empresas.find((e) => e.id === empresaId);
  if (!ind || !ind.captura || !area || !esDiaria(area) || !empresa) return { error: "Indicador no válido." } as const;
  if (!puedeRegistrar(u, ind.area_id)) return { error: "Solo puedes registrar datos de tu área." } as const;
  return { u, ind, area, empresa, cap: ind.captura } as const;
}

export async function guardarMovimiento(e: EntradaMovimiento): Promise<RespuestaMovimiento> {
  const c = await contexto(e.indicadorId, e.empresaId);
  if ("error" in c) return { ok: false, error: c.error! };
  const { u, ind, cap } = c;

  const hoy = hoyLima();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.fecha) || e.fecha > hoy || e.fecha < "2020-01-01") {
    return { ok: false, error: "La fecha no es válida (no puede ser futura)." };
  }

  const valores: Valores = {};
  let lineas: number[] | null = null;
  let detalle: string | null = null;

  if (e.tipo === "presupuesto") {
    if (!cap.presupuesto) return { ok: false, error: "Este indicador no tiene presupuesto." };
    const p = e.valores?.[cap.presupuesto.key];
    if (!isNum(p) || p < 0) return { ok: false, error: "Escribe el presupuesto del mes." };
    valores[cap.presupuesto.key] = p;
  } else {
    if (cap.lineas) {
      const l = (e.lineas ?? []).filter(isNum);
      if (l.length === 0) return { ok: false, error: `Escribe al menos un monto de ${cap.lineas.label.toLowerCase()}.` };
      if (l.some((x) => x <= 0)) return { ok: false, error: "Cada monto debe ser mayor que cero." };
      if (l.length > 30) return { ok: false, error: "Máximo 30 montos por registro." };
      lineas = l.map((x) => Math.round(x * 100) / 100);
      valores[cap.lineas.key] = Math.round(lineas.reduce((a, b) => a + b, 0) * 100) / 100;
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
    if (cap.campos?.length && Object.keys(valores).length === 0 && !cap.lineas) {
      return { ok: false, error: "Completa al menos un dato." };
    }
    if (cap.texto) {
      detalle = (e.detalle ?? "").trim().slice(0, 200);
      if (!detalle) return { ok: false, error: `Falta: ${cap.texto.label}.` };
    }
  }

  const evidencia = (e.evidencia ?? []).map((x) => x.trim()).filter(Boolean);
  if (evidencia.length > MAX_EVIDENCIAS) return { ok: false, error: `Máximo ${MAX_EVIDENCIAS} evidencias por registro.` };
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
  };

  const s = db();
  let guardado: Movimiento | null = null;
  if (e.id) {
    const { data: actual } = await s.from("movimientos").select("id, area_id, creado_en").eq("id", e.id).maybeSingle();
    if (!actual || actual.area_id !== ind.area_id) return { ok: false, error: "El registro no existe." };
    if (diaDeCreacion(actual.creado_en) !== hoy) return { ok: false, error: "Solo se puede corregir el mismo día en que se registró." };
    const { data, error } = await s
      .from("movimientos")
      .update({ ...fila, actualizado_en: new Date().toISOString() })
      .eq("id", e.id)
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
    accion: e.id ? "registro corregido" : "registro diario",
    detalle: { indicador: ind.nombre, empresa: c.empresa.nombre, fecha: e.fecha, tipo: e.tipo, valores, lineas, detalle },
  });
  // La pantalla de registro actualiza su lista sola; solo se renueva lo que leen Panel e Indicadores
  updateTag("datos-kpis");

  return { ok: true, movimiento: guardado, mensaje: e.id ? "Corregido" : "Guardado" };
}

export async function eliminarMovimiento(id: string): Promise<{ ok: boolean; error?: string }> {
  const u = await requerirUsuario();
  const s = db();
  const { data: actual } = await s.from("movimientos").select(COLUMNAS).eq("id", id).maybeSingle();
  if (!actual || !puedeRegistrar(u, actual.area_id)) return { ok: false, error: "El registro no existe." };
  if (diaDeCreacion(actual.creado_en) !== hoyLima()) return { ok: false, error: "Solo se puede borrar el mismo día en que se registró." };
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
