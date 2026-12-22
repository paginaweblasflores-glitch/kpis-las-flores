"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/supabase";
import { contextoInocuidad, puntosChecklist, sincronizarIndicadores } from "@/lib/inocuidad/servidor";
import { CONTROLES_MOF, ESTADOS_HALLAZGO, MARCAS, ZONAS, consolidar, errorPeriodo, lunesDe } from "@/lib/inocuidad/core";

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida.");
const texto = (max: number) => z.string().trim().max(max).default("");
const zona = z.enum(ZONAS.map((x) => x.clave) as [string, ...string[]]);
const marca = z.enum(MARCAS).optional();

const schema = z.object({
  id: z.uuid().nullable(),
  desde: fecha,
  fecha_inspeccion: fecha,
  inspector: texto(120),
  respuestas: z.record(
    z.string().regex(/^\d+$/),
    z.object({
      cocina: marca,
      azafate: marca,
      karaoke: marca,
      obs: texto(600).optional(),
      obs_zona: z.object({ cocina: texto(600).optional(), azafate: texto(600).optional(), karaoke: texto(600).optional() }).optional(),
    }),
  ),
  responsables: z.object({ cocina: texto(120).optional(), azafate: texto(120).optional(), karaoke: texto(120).optional() }),
  control_mof: z.object(Object.fromEntries(CONTROLES_MOF.map((c) => [c.clave, texto(60).optional()]))),
  observaciones: texto(3000),
  hallazgos: z
    .array(
      z.object({
        id: z.uuid(),
        punto_numero: z.number().int().positive().nullable(),
        zonas: z.array(zona),
        zona_texto: texto(120),
        hallazgo: z.string().trim().min(1, "Cada hallazgo necesita su descripción.").max(1000),
        accion: texto(1000),
        responsable: texto(120),
        plazo: texto(60),
        estado: z.enum(ESTADOS_HALLAZGO.map((e) => e.valor) as [string, ...string[]]),
      }),
    )
    .max(100),
});

export type ResultadoGuardar = { ok?: string; error?: string; id?: string };

/**
 * Guarda la hoja completa (cabecera, marcas, hallazgos y pie) y actualiza los indicadores
 * de Inocuidad con lo que aporta (Inspecciones, Registros conformes, Hallazgos).
 */
export async function guardarInspeccion(datos: unknown): Promise<ResultadoGuardar> {
  try {
    const ctx = await contextoInocuidad();
    if (!ctx.escribir) return { error: "Solo el área de Inocuidad llena las inspecciones." };
    const d = schema.parse(datos);
    const periodo = errorPeriodo(d.desde, d.fecha_inspeccion, ctx.hoy);
    if (periodo) return { error: periodo };
    const s = db();

    const puntos = await puntosChecklist();
    const { celdas, marcadas } = consolidar(puntos, d.respuestas, []);
    const ahora = new Date().toISOString();

    const fila = {
      semana_inicio: lunesDe(d.fecha_inspeccion), // una hoja por semana: la de su último día
      desde: d.desde,
      fecha_inspeccion: d.fecha_inspeccion,
      inspector: d.inspector || null,
      respuestas: d.respuestas,
      responsables: d.responsables,
      control_mof: d.control_mof,
      observaciones: d.observaciones || null,
      completa: celdas > 0 && marcadas >= celdas,
      actualizado_en: ahora,
    };

    // Una hoja guardada no cambia de negocio: se edita la del negocio con que se creó
    const r = d.id
      ? await s.from("inocuidad_inspeccion").update(fila).eq("id", d.id).in("empresa_id", ctx.cat.empresas.map((e) => e.id)).select("id, empresa_id").single()
      : await s.from("inocuidad_inspeccion").insert({ ...fila, empresa_id: ctx.empresa.id, creado_por: ctx.u.id }).select("id, empresa_id").single();
    if (r.error) {
      if (r.error.code === "23505") return { error: `Ya hay otra hoja de ${ctx.empresa.nombre} que termina en esa semana. Ábrela desde la lista o cambia «Hasta».` };
      if (/desde/.test(r.error.message)) return { error: "Falta ejecutar database/26_inocuidad_inspeccion_periodo.sql en Supabase." };
      if (/inocuidad_inspeccion/.test(r.error.message)) return { error: "Falta ejecutar database/22_inocuidad_inspeccion.sql en Supabase." };
      return { error: "No se pudo guardar la inspección: " + r.error.message };
    }
    const id = r.data.id as string;
    const empresaId = r.data.empresa_id as number;

    // Hallazgos: se guardan los de la hoja y se quitan los que ya no están
    const { data: antes } = await s.from("inocuidad_hallazgo").select("id, estado, cerrado_en").eq("inspeccion_id", id);
    const previo = new Map((antes ?? []).map((h) => [h.id as string, h]));
    const ids = d.hallazgos.map((h) => h.id);
    const quitar = [...previo.keys()].filter((x) => !ids.includes(x));
    if (quitar.length) {
      const { error } = await s.from("inocuidad_hallazgo").delete().in("id", quitar).eq("inspeccion_id", id);
      if (error) return { error: "No se pudieron actualizar los hallazgos: " + error.message, id };
    }
    if (d.hallazgos.length) {
      const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
      const { error } = await s.from("inocuidad_hallazgo").upsert(
        d.hallazgos.map((h, i) => {
          const p = previo.get(h.id);
          // «Solucionado» guarda la fecha de cierre; si se reabre, se borra
          const cerrado_en = h.estado === "solucionado" ? (p?.estado === "solucionado" ? p.cerrado_en : hoy) : null;
          return {
            ...h,
            inspeccion_id: id,
            empresa_id: empresaId,
            orden: i,
            cerrado_en,
            actualizado_en: ahora,
            zona_texto: h.zona_texto || null,
            accion: h.accion || null,
            responsable: h.responsable || null,
            plazo: h.plazo || null,
          };
        }),
      );
      if (error) return { error: "No se pudieron guardar los hallazgos: " + error.message, id };
    }

    await sincronizarIndicadores(id, ctx.u.id);
    updateTag("inocuidad");
    updateTag("datos-kpis");
    return { ok: fila.completa ? "Inspección completa: los indicadores ya se actualizaron." : `Guardado. Faltan ${celdas - marcadas} casillas por marcar.`, id };
  } catch (e) {
    if (e instanceof z.ZodError) return { error: e.issues[0]?.message ?? "Datos no válidos." };
    return { error: e instanceof Error ? e.message : "No se pudo guardar." };
  }
}
