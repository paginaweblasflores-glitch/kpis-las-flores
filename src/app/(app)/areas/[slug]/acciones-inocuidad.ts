"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/supabase";
import { contextoInocuidad } from "@/lib/inocuidad/servidor";
import { MESES_UNIFORME } from "@/lib/inocuidad/uniformes";
import { claveOpcion } from "@/lib/diario";
import { MAX_EVIDENCIAS, esEvidenciaValida, unirEvidencias } from "@/lib/evidencia";
import { fecha as fechaTexto, hoyISO, sumarDias, sumarMesesFecha } from "@/lib/gc";
import { actividadInforme, fechasDe, idInformeSemanal, type Actividad } from "@/lib/inocuidad/cronograma";
import type { EstadoForm } from "@/components/gc/form-accion";
import type { ItemLinea } from "@/lib/types";

const FECHA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Indica la fecha.");

async function escritor() {
  const ctx = await contextoInocuidad();
  if (!ctx.escribir) throw new Error("Solo el área de Inocuidad registra en este módulo.");
  return ctx;
}

function refrescar() {
  updateTag("inocuidad");
  updateTag("datos-kpis");
}

const errorTexto = (e: unknown) => (e instanceof z.ZodError ? (e.issues[0]?.message ?? "Datos no válidos.") : e instanceof Error ? e.message : "No se pudo guardar.");

// ---------------------------------------------------------------------------- Vencimientos → indicador «Cronograma de vencimientos»
const renovacionSchema = z.object({
  opcion: z.string().min(1, "Elige qué se renovó."),
  fecha: FECHA,
  evidencia: z.array(z.string()).max(MAX_EVIDENCIAS).default([]),
});

/** Registra una renovación (ITSE, fumigación…): queda en el indicador igual que si se registrara a mano. */
export async function registrarRenovacion(datos: unknown): Promise<{ ok?: string; error?: string }> {
  try {
    const ctx = await escritor();
    const ind = ctx.indicadores.vencimientos;
    if (!ind?.captura?.items) return { error: "No se encontró el indicador «Cronograma de vencimientos»." };
    const d = renovacionSchema.parse(datos);
    if (d.fecha > ctx.hoy) return { error: "La fecha de renovación no puede ser futura." };
    const op = ind.captura.items.opciones?.find((o) => o.id === d.opcion);
    if (!op) return { error: "Control no válido." };
    if (d.evidencia.some((x) => !esEvidenciaValida(x, ind.area_id))) return { error: "La evidencia debe ser un archivo cargado o un enlace https://." };
    const linea: ItemLinea = { opcion: op.id, titulo: op.nombre, ...(d.evidencia.length ? { evidencia: d.evidencia } : {}) };
    const { error } = await db()
      .from("movimientos")
      .insert({
        empresa_id: ctx.empresa.id,
        area_id: ind.area_id,
        indicador_id: ind.id,
        fecha: d.fecha,
        tipo: "registro",
        valores: { [claveOpcion(op.id)]: 1, [ind.captura.items.cuenta]: 1 },
        lineas: [linea],
        evidencia: d.evidencia.length ? unirEvidencias(d.evidencia) : null,
        creado_por: ctx.u.id,
      });
    if (error) return { error: "No se pudo registrar: " + error.message };
    refrescar();
    const vence = sumarMesesFecha(d.fecha, op.meses ?? 12);
    return { ok: `${op.nombre}: renovado el ${fechaTexto(d.fecha)}. Vence el ${fechaTexto(vence)}.` };
  } catch (e) {
    return { error: errorTexto(e) };
  }
}

// ---------------------------------------------------------------------------- Capacitaciones → indicador «Capacitaciones»
const capacitacionSchema = z.object({
  opcion: z.string().min(1, "Elige la capacitación del plan."),
  fecha: FECHA,
  participantes: z.number({ error: "Indica cuántos participaron." }).int().min(1, "Indica cuántos participaron.").max(999),
  conforme: z.boolean(),
  evidencia: z.array(z.string()).max(MAX_EVIDENCIAS).default([]),
});

/** Registra una capacitación del plan como realizada (participantes, si fue conforme y la lista firmada). */
export async function registrarCapacitacion(datos: unknown): Promise<{ ok?: string; error?: string }> {
  try {
    const ctx = await escritor();
    const ind = ctx.indicadores.capacitaciones;
    const it = ind?.captura?.items;
    if (!ind || !it) return { error: "No se encontró el indicador «Capacitaciones»." };
    const d = capacitacionSchema.parse(datos);
    if (d.fecha > ctx.hoy) return { error: "La fecha no puede ser futura." };
    const op = it.opciones?.find((o) => o.id === d.opcion);
    if (!op) return { error: "Capacitación no válida." };
    if (ind.captura?.evidencia === "obligatoria" && !d.evidencia.length) return { error: "Adjunta la lista firmada o una foto de la capacitación." };
    if (d.evidencia.some((x) => !esEvidenciaValida(x, ind.area_id))) return { error: "La evidencia debe ser un archivo cargado o un enlace https://." };
    const valores: Record<string, number> = { [claveOpcion(op.id)]: 1, [it.cuenta]: 1 };
    if (it.estado) valores[it.estado.key] = d.conforme ? 1 : 0;
    if (it.numero) valores[it.numero.key] = d.participantes;
    const linea: ItemLinea = { opcion: op.id, titulo: op.nombre, ok: d.conforme, numero: d.participantes, evidencia: d.evidencia };
    const { error } = await db()
      .from("movimientos")
      .insert({
        empresa_id: ctx.empresa.id,
        area_id: ind.area_id,
        indicador_id: ind.id,
        fecha: d.fecha,
        tipo: "registro",
        valores,
        lineas: [linea],
        evidencia: d.evidencia.length ? unirEvidencias(d.evidencia) : null,
        creado_por: ctx.u.id,
      });
    if (error) return { error: "No se pudo registrar: " + error.message };
    refrescar();
    return { ok: `«${op.nombre}» registrada el ${fechaTexto(d.fecha)} con ${d.participantes} participantes.` };
  } catch (e) {
    return { error: errorTexto(e) };
  }
}

// ---------------------------------------------------------------------------- Uniformes
const entregaSchema = z.object({
  mozo_id: z.union([z.uuid(), z.literal("")]).default(""),
  nuevo_nombre: z.string().trim().max(120).default(""),
  grupo: z.string().trim().max(40).default(""),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Indica la fecha de entrega."),
  observacion: z.string().trim().max(500).default(""),
});

/** Registra la entrega de uniforme a una persona (o a una nueva, que se suma a la lista). Vence a los 6 meses. */
export async function registrarEntrega(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  try {
    const ctx = await escritor();
    const d = entregaSchema.parse(Object.fromEntries(fd));
    if (d.fecha > hoyISO()) return { error: "La fecha de entrega no puede ser futura." };
    const s = db();

    let mozo: { id: string; nombre: string } | null = null;
    if (d.mozo_id) {
      const { data } = await s.from("inocuidad_mozo").select("id, nombre").eq("id", d.mozo_id).eq("empresa_id", ctx.empresa.id).maybeSingle();
      mozo = data;
    } else if (d.nuevo_nombre.length >= 3) {
      const nombre = d.nuevo_nombre.replace(/\s+/g, " ");
      const { data: existe } = await s.from("inocuidad_mozo").select("id, nombre").eq("empresa_id", ctx.empresa.id).ilike("nombre", nombre).maybeSingle();
      if (existe) mozo = existe;
      else {
        const { data, error } = await s.from("inocuidad_mozo").insert({ empresa_id: ctx.empresa.id, nombre, grupo: d.grupo || null }).select("id, nombre").single();
        if (error) return { error: "No se pudo agregar a la persona: " + error.message };
        mozo = data;
      }
    } else return { error: "Busca y elige a la persona de la lista." };
    if (!mozo) return { error: "Persona no encontrada." };

    const { count } = await s.from("inocuidad_uniforme_entrega").select("id", { count: "exact", head: true }).eq("mozo_id", mozo.id).eq("fecha", d.fecha);
    if (count) return { error: `${mozo.nombre} ya tiene una entrega registrada el ${fechaTexto(d.fecha)}.` };

    const vence = sumarMesesFecha(d.fecha, MESES_UNIFORME);
    const { error } = await s.from("inocuidad_uniforme_entrega").insert({
      mozo_id: mozo.id,
      empresa_id: ctx.empresa.id,
      fecha: d.fecha,
      vence,
      observacion: d.observacion || null,
      creado_por: ctx.u.id,
    });
    if (error) return { error: "No se pudo registrar: " + error.message };
    refrescar();
    return { ok: `${mozo.nombre}: uniforme entregado el ${fechaTexto(d.fecha)}. Renueva el ${fechaTexto(vence)}.` };
  } catch (e) {
    return { error: errorTexto(e) };
  }
}

/** Borra una entrega mal registrada. */
export async function eliminarEntrega(fd: FormData) {
  const ctx = await escritor();
  await db().from("inocuidad_uniforme_entrega").delete().eq("id", z.uuid().parse(fd.get("id"))).eq("empresa_id", ctx.empresa.id);
  refrescar();
}

/** Saca a una persona de la lista (dejó de trabajar); sus entregas quedan en el historial. */
export async function darDeBaja(fd: FormData) {
  const ctx = await escritor();
  await db().from("inocuidad_mozo").update({ activo: false, actualizado_en: new Date().toISOString() }).eq("id", z.uuid().parse(fd.get("id"))).eq("empresa_id", ctx.empresa.id);
  refrescar();
}

// ---------------------------------------------------------------------------- Cronograma
const actividadSchema = z
  .object({
    nombre: z.string().trim().min(3, "Escribe el nombre de la actividad.").max(160),
    descripcion: z.string().trim().max(1000).default(""),
    categoria: z.enum(["inspeccion", "reunion", "capacitacion", "otro"]),
    frecuencia: z.enum(["unica", "diaria", "semanal", "mensual"]),
    dias_semana: z.array(z.coerce.number().int().min(1).max(7)).default([]),
    dia_mes: z.union([z.coerce.number().int().min(1).max(31), z.literal("")]).default(""),
    fecha_inicio: FECHA,
    fecha_fin: z.union([FECHA, z.literal("")]).default(""),
    hora: z.union([z.string().regex(/^\d{2}:\d{2}$/), z.literal("")]).default(""),
    dias_aviso: z.coerce.number().int().min(0).max(60),
  })
  .refine((d) => d.frecuencia !== "semanal" || d.dias_semana.length > 0, { message: "Elige al menos un día de la semana." })
  .refine((d) => d.frecuencia !== "mensual" || d.dia_mes !== "", { message: "Indica el día del mes." })
  .refine((d) => !d.fecha_fin || d.fecha_fin >= d.fecha_inicio, { message: "La fecha final no puede ser antes del inicio." });

/** Programa una actividad del área (única o repetida). La campanita avisa los días de aviso antes. */
export async function crearActividad(_prev: EstadoForm, fd: FormData): Promise<EstadoForm> {
  try {
    const ctx = await escritor();
    const d = actividadSchema.parse({ ...Object.fromEntries(fd), dias_semana: fd.getAll("dias_semana") });
    const { error } = await db()
      .from("inocuidad_actividad")
      .insert({
        empresa_id: ctx.empresa.id,
        nombre: d.nombre,
        descripcion: d.descripcion || null,
        categoria: d.categoria,
        // «Todos los días» se guarda como semanal con los siete días
        frecuencia: d.frecuencia === "diaria" ? "semanal" : d.frecuencia,
        dias_semana: d.frecuencia === "diaria" ? [1, 2, 3, 4, 5, 6, 7] : d.frecuencia === "semanal" ? d.dias_semana : [],
        dia_mes: d.frecuencia === "mensual" ? d.dia_mes : null,
        fecha_inicio: d.fecha_inicio,
        fecha_fin: d.frecuencia === "unica" ? null : d.fecha_fin || null,
        hora: d.hora || null,
        dias_aviso: d.dias_aviso,
        creado_por: ctx.u.id,
      });
    if (error) return { error: /inocuidad_actividad/.test(error.message) ? "Falta ejecutar database/23_inocuidad_cronograma.sql en Supabase." : "No se pudo programar: " + error.message };
    refrescar();
    return { ok: `«${d.nombre}» quedó programada.` };
  } catch (e) {
    return { error: errorTexto(e) };
  }
}

/** La actividad fija de los sábados no está en la base hasta que se marca o se cambia su aviso. */
async function asegurarInforme(id: unknown, empresaId: number, usuarioId: string) {
  if (id !== idInformeSemanal(empresaId)) return;
  const { error } = await db().from("inocuidad_actividad").upsert({ ...actividadInforme(empresaId), empresa_id: empresaId, creado_por: usuarioId }, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw new Error("No se pudo guardar la actividad: " + error.message);
}

async function actividadPropia(id: unknown, empresaId: number) {
  const { data } = await db()
    .from("inocuidad_actividad")
    .select("id, nombre, descripcion, categoria, frecuencia, dias_semana, dia_mes, fecha_inicio, fecha_fin, hora, dias_aviso")
    .eq("id", z.uuid().parse(id))
    .eq("empresa_id", empresaId)
    .maybeSingle();
  return data as Actividad | null;
}

/** Marca lo que pasó con una actividad en una fecha (cumplida o no cumplida) o la vuelve a pendiente. */
export async function marcarActividad(fd: FormData) {
  const ctx = await escritor();
  const fecha = FECHA.parse(fd.get("fecha"));
  const valor = z.enum(["cumplida", "no_cumplida", "pendiente"]).parse(fd.get("valor"));
  await asegurarInforme(fd.get("id"), ctx.empresa.id, ctx.u.id);
  const a = await actividadPropia(fd.get("id"), ctx.empresa.id);
  // Solo en una fecha que de verdad le toca y que ya llegó
  if (!a || fecha > ctx.hoy || !fechasDe(a, fecha, fecha).length) return;
  const t = db().from("inocuidad_actividad_registro");
  const { error } =
    valor === "pendiente"
      ? await t.delete().eq("actividad_id", a.id).eq("fecha", fecha)
      : await t.upsert({ actividad_id: a.id, fecha, estado: valor, creado_por: ctx.u.id }, { onConflict: "actividad_id,fecha" });
  if (error) throw new Error("No se pudo marcar la actividad: " + error.message);
  refrescar();
}

/** Cambia cuántos días antes avisa la campanita. */
export async function cambiarAvisoActividad(fd: FormData) {
  const ctx = await escritor();
  const dias_aviso = z.coerce.number().int().min(0).max(60).parse(fd.get("valor"));
  await asegurarInforme(fd.get("id"), ctx.empresa.id, ctx.u.id);
  const { error } = await db().from("inocuidad_actividad").update({ dias_aviso }).eq("id", z.uuid().parse(fd.get("id"))).eq("empresa_id", ctx.empresa.id);
  if (error) throw new Error("No se pudo cambiar el aviso: " + error.message);
  refrescar();
}

/** Deja de programar una actividad desde hoy. Si ya venía de antes, lo pasado queda en el calendario. */
export async function quitarActividad(fd: FormData) {
  const ctx = await escritor();
  const a = await actividadPropia(fd.get("id"), ctx.empresa.id);
  if (!a || a.id === idInformeSemanal(ctx.empresa.id)) return; // la del informe es fija
  const conPasado = a.frecuencia !== "unica" && a.fecha_inicio < ctx.hoy;
  const { error } = await db()
    .from("inocuidad_actividad")
    .update(conPasado ? { fecha_fin: sumarDias(ctx.hoy, -1) } : { activo: false })
    .eq("id", a.id);
  if (error) throw new Error("No se pudo quitar la actividad: " + error.message);
  refrescar();
}
