"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirUsuario } from "@/lib/auth";
import { db } from "@/lib/supabase";

/** Vuelve a Registrar; con proyecto, lo deja abierto. */
function resultado(tipo: string, proyectoId?: string): never {
  revalidatePath("/cronograma/sistemas");
  const guardado = `/registrar?proyectos_guardado=${encodeURIComponent(tipo)}`;
  redirect(proyectoId ? `${guardado}&proyecto=${encodeURIComponent(proyectoId)}#proyecto-${proyectoId}` : `${guardado}#proyectos`);
}

function errorFormulario(mensaje: string): never {
  redirect(`/registrar?proyectos_error=${encodeURIComponent(mensaje)}#proyectos`);
}

async function requerirSistemas() {
  const usuario = await requerirUsuario();
  if (usuario.rol !== "sistemas") errorFormulario("Solo el Área de Sistemas puede modificar el seguimiento.");
  return usuario;
}

function texto(formData: FormData, campo: string, maximo: number) {
  const valor = formData.get(campo);
  return typeof valor === "string" ? valor.trim().slice(0, maximo) : "";
}

/** Enlace del sistema publicado: solo https, o vacío para quitarlo. */
function enlaceDe(formData: FormData) {
  const valor = texto(formData, "enlace", 300);
  if (!valor) return null;
  try {
    const u = new URL(valor);
    return u.protocol === "https:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

function fechaValida(fecha: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const valor = new Date(`${fecha}T00:00:00.000Z`);
  return !Number.isNaN(valor.getTime()) && valor.toISOString().slice(0, 10) === fecha;
}

/** Fases del desarrollo de software: cada una vale lo mismo, 100 % entre 5 = 20 %. */
const ETAPAS = ["Análisis de requerimientos", "Diseño", "Desarrollo", "Pruebas", "Despliegue"];

/** Reparte el periodo del proyecto en partes iguales para sus etapas. */
function repartir(inicio: string, fin: string) {
  const a = Date.parse(inicio);
  const dias = Math.round((Date.parse(fin) - a) / 864e5) + 1;
  const iso = (d: number) => new Date(a + Math.min(d, dias - 1) * 864e5).toISOString().slice(0, 10);
  return ETAPAS.map((nombre, i) => {
    const desde = Math.floor((i * dias) / ETAPAS.length);
    const hasta = Math.max(desde, Math.floor(((i + 1) * dias) / ETAPAS.length) - 1);
    return { nombre, fecha_inicio: iso(desde), fecha_fin: iso(hasta) };
  });
}

export async function crearProyecto(formData: FormData) {
  const usuario = await requerirSistemas();
  const nombre = texto(formData, "nombre", 120);
  const responsable = texto(formData, "responsable", 120);
  const fechaInicio = texto(formData, "fecha_inicio", 10);
  const fechaFin = texto(formData, "fecha_fin", 10);
  const enlace = enlaceDe(formData);
  const empresaId = Number(texto(formData, "empresa_id", 4)) || null;

  if (nombre.length < 2 || responsable.length < 2) errorFormulario("Completa el nombre del proyecto y su responsable.");
  if (enlace === undefined) errorFormulario("El enlace debe empezar con https://");
  if (!empresaId) errorFormulario("Elige el negocio del proyecto.");
  if (!fechaValida(fechaInicio) || !fechaValida(fechaFin) || fechaFin < fechaInicio) {
    errorFormulario("Las fechas del proyecto no son válidas.");
  }

  const { data: repetido } = await db().from("proyectos").select("id").ilike("nombre", nombre.replace(/[%_\\]/g, "\\$&")).limit(1);
  if (repetido?.length) errorFormulario("Ya existe un proyecto con ese nombre.");

  const { data: proyecto, error } = await db()
    .from("proyectos")
    .insert({ nombre, responsable, fecha_inicio: fechaInicio, fecha_fin: fechaFin, creado_por: usuario.id, ...(enlace ? { enlace } : {}), empresa_id: empresaId })
    .select("id")
    .single();
  if (error || !proyecto) errorFormulario("No se pudo guardar el proyecto.");
  const { error: errorEtapas } = await db()
    .from("proyecto_actividades")
    .insert(repartir(fechaInicio, fechaFin).map((e) => ({ ...e, proyecto_id: proyecto.id, responsable, creado_por: usuario.id })));
  if (errorEtapas) errorFormulario("El proyecto se guardó, pero no sus etapas. Agrégalas a mano.");
  resultado("proyecto", proyecto.id);
}

export async function crearActividad(formData: FormData) {
  const usuario = await requerirSistemas();
  const proyectoId = texto(formData, "proyecto_id", 36);
  const nombre = texto(formData, "nombre", 160);
  const responsable = texto(formData, "responsable", 120);
  const fechaInicio = texto(formData, "fecha_inicio", 10);
  const fechaFin = texto(formData, "fecha_fin", 10);

  if (!proyectoId || nombre.length < 2 || responsable.length < 2) {
    errorFormulario("Completa el proyecto, la actividad y su responsable.");
  }
  if (!fechaValida(fechaInicio) || !fechaValida(fechaFin) || fechaFin < fechaInicio) {
    errorFormulario("Las fechas de la actividad no son válidas.");
  }

  const { data: proyecto, error: errorProyecto } = await db()
    .from("proyectos")
    .select("fecha_inicio, fecha_fin")
    .eq("id", proyectoId)
    .maybeSingle();
  if (errorProyecto) errorFormulario("No se pudo verificar el proyecto seleccionado.");
  if (!proyecto) errorFormulario("El proyecto seleccionado no existe.");
  if (fechaInicio < proyecto.fecha_inicio || fechaFin > proyecto.fecha_fin) {
    errorFormulario("Las fechas de la actividad deben estar dentro del periodo del proyecto.");
  }

  const { error } = await db().from("proyecto_actividades").insert({
    proyecto_id: proyectoId,
    nombre,
    responsable,
    fecha_inicio: fechaInicio,
    fecha_fin: fechaFin,
    creado_por: usuario.id,
  });
  if (error) errorFormulario("No se pudo guardar la actividad.");
  resultado("actividad", proyectoId);
}

export async function actualizarAvance(formData: FormData) {
  await requerirSistemas();
  const actividadId = texto(formData, "actividad_id", 36);
  const avanceTexto = texto(formData, "avance", 3);
  const avance = Number(avanceTexto);

  if (!actividadId || !/^\d{1,3}$/.test(avanceTexto) || !Number.isInteger(avance) || avance < 0 || avance > 100) {
    errorFormulario("El avance debe ser un número entero entre 0 y 100.");
  }

  const { data, error } = await db()
    .from("proyecto_actividades")
    .update({ avance, actualizado_en: new Date().toISOString() })
    .eq("id", actividadId)
    .select("proyecto_id")
    .maybeSingle();
  if (error) errorFormulario("No se pudo actualizar el avance.");
  resultado("avance", data?.proyecto_id);
}

export async function guardarEnlace(formData: FormData) {
  await requerirSistemas();
  const proyectoId = texto(formData, "proyecto_id", 36);
  const enlace = enlaceDe(formData);
  if (enlace === undefined) errorFormulario("El enlace debe empezar con https://");
  const { error } = await db().from("proyectos").update({ enlace, actualizado_en: new Date().toISOString() }).eq("id", proyectoId);
  if (error) errorFormulario("No se pudo guardar el enlace.");
  resultado("enlace", proyectoId);
}

export async function borrarProyecto(formData: FormData) {
  await requerirSistemas();
  // Sus etapas se borran con él (on delete cascade)
  const { error } = await db().from("proyectos").delete().eq("id", texto(formData, "proyecto_id", 36));
  if (error) errorFormulario("No se pudo borrar el proyecto.");
  resultado("borrado");
}

export async function borrarActividad(formData: FormData) {
  await requerirSistemas();
  const { data, error } = await db().from("proyecto_actividades").delete().eq("id", texto(formData, "actividad_id", 36)).select("proyecto_id").maybeSingle();
  if (error) errorFormulario("No se pudo borrar la etapa.");
  resultado("borrado", data?.proyecto_id);
}
