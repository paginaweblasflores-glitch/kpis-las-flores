import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/supabase";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo } from "@/lib/data";
import { puedeRegistrar, puedeVerArea } from "@/lib/permisos";
import type { Indicador } from "@/lib/types";
import { paraEmpresa } from "@/lib/diario";
import { hoyISO } from "@/lib/gc";
import { zonaTextoAlDia, type Inspeccion, type Punto } from "./core";

export const SLUG = "inocuidad";
export const TAG_INOCUIDAD = "inocuidad";

/**
 * Contexto de cada pantalla del módulo: el usuario, el área, el negocio activo y qué puede hacer.
 * Ver y escribir: solo Inocuidad.
 */
export const contextoInocuidad = cache(async () => {
  const [u, cat, sel] = await Promise.all([requerirUsuario(), obtenerCatalogo(), empresaSeleccionada()]);
  const area = cat.areas.find((a) => a.slug === SLUG);
  if (!area || !puedeVerArea(u, area.id)) notFound();
  // Las tareas del módulo son solo de Inocuidad; Gerencia y Administración ven sus indicadores
  if (u.area_id !== area.id) redirect(`/areas/${SLUG}`);
  const empresa = cat.empresas.find((e) => e.slug === sel) ?? cat.empresas[0];
  const indicadores = cat.indicadores.filter((i) => i.area_id === area.id).map((i) => paraEmpresa(i, empresa.id));
  const ind = (codigo: string) => indicadores.find((i) => i.codigo === codigo) ?? null;
  return {
    u,
    cat,
    area,
    empresa,
    escribir: puedeRegistrar(u, area.id),
    hoy: hoyISO(),
    indicadores: {
      inspecciones: ind("inspecciones"),
      registros: ind("registros_conformes"),
      hallazgos: ind("hallazgos"),
      capacitaciones: ind("capacitaciones_inocuidad"),
      vencimientos: ind("vencimientos"),
    },
  };
});
export type ContextoInocuidad = Awaited<ReturnType<typeof contextoInocuidad>>;

/** Los puntos del checklist, en orden (catálogo: 5 min). */
export const puntosChecklist = unstable_cache(
  async () => {
    const { data, error } = await db().from("inocuidad_checklist_punto").select("numero, seccion, texto, plan").eq("activo", true).order("numero");
    if (error) throw new Error("Falta ejecutar database/22_inocuidad_inspeccion.sql en Supabase.");
    return (data ?? []) as Punto[];
  },
  ["inocuidad-puntos-v1"],
  { revalidate: 300, tags: [TAG_INOCUIDAD] },
);

const CAMPOS = "id, empresa_id, semana_inicio, desde, fecha_inspeccion, inspector, respuestas, responsables, control_mof, observaciones";

/** Una hoja con sus hallazgos, o null si no existe. */
export async function inspeccionPorId(id: string): Promise<Inspeccion | null> {
  const s = db();
  const [{ data: i }, { data: h }] = await Promise.all([
    s.from("inocuidad_inspeccion").select(CAMPOS).eq("id", id).maybeSingle(),
    s.from("inocuidad_hallazgo").select("id, punto_numero, zonas, zona_texto, hallazgo, accion, responsable, plazo, estado").eq("inspeccion_id", id).order("orden"),
  ]);
  if (!i) return null;
  return {
    ...i,
    desde: i.desde ?? i.semana_inicio, // hojas anteriores al script 26
    inspector: i.inspector ?? "",
    observaciones: i.observaciones ?? "",
    hallazgos: (h ?? []).map((x) => ({ ...x, zona_texto: zonaTextoAlDia(x.zona_texto ?? "", x.zonas, x.punto_numero), accion: x.accion ?? "", responsable: x.responsable ?? "", plazo: x.plazo ?? "" })),
  } as Inspeccion;
}

import { aporteDeHoja } from "./aporte";

/**
 * Crea, actualiza o quita los registros de la hoja en los indicadores de Inocuidad.
 * Solo toca los registros que la propia hoja creó (sus enlaces quedan en inocuidad_inspeccion).
 */
export async function sincronizarIndicadores(inspeccionId: string, usuarioId: string) {
  const s = db();
  const [{ data: fila }, hoja, puntos, ctx] = await Promise.all([
    s.from("inocuidad_inspeccion").select("empresa_id, fecha_inspeccion, completa, mov_inspecciones, mov_registros, mov_hallazgos").eq("id", inspeccionId).single(),
    inspeccionPorId(inspeccionId),
    puntosChecklist(),
    contextoInocuidad(),
  ]);
  if (!fila || !hoja) return;
  const aporte = aporteDeHoja(hoja, puntos, fila.completa);
  const pares: [keyof typeof aporte, "mov_inspecciones" | "mov_registros" | "mov_hallazgos", Indicador | null][] = [
    ["inspecciones", "mov_inspecciones", ctx.indicadores.inspecciones],
    ["registros", "mov_registros", ctx.indicadores.registros],
    ["hallazgos", "mov_hallazgos", ctx.indicadores.hallazgos],
  ];
  const enlaces: Record<string, string | null> = {};
  for (const [clave, col, ind] of pares) {
    const actual = fila[col] as string | null;
    const datos = aporte[clave];
    if (!ind) continue;
    if (!datos) {
      if (actual) await s.from("movimientos").delete().eq("id", actual).eq("indicador_id", ind.id);
      enlaces[col] = null;
      continue;
    }
    const mov = { empresa_id: fila.empresa_id, area_id: ind.area_id, indicador_id: ind.id, fecha: fila.fecha_inspeccion, tipo: "registro", valores: datos.valores, lineas: datos.lineas, detalle: null, evidencia: null };
    if (actual) {
      const { data } = await s.from("movimientos").update({ ...mov, actualizado_en: new Date().toISOString() }).eq("id", actual).select("id").maybeSingle();
      if (data) {
        enlaces[col] = actual;
        continue;
      }
    }
    const { data, error } = await s.from("movimientos").insert({ ...mov, creado_por: usuarioId }).select("id").single();
    if (error) throw new Error("No se pudo enviar al indicador «" + ind.nombre + "»: " + error.message);
    enlaces[col] = data.id;
  }
  await s.from("inocuidad_inspeccion").update(enlaces).eq("id", inspeccionId);
}
