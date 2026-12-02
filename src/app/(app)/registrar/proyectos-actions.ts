"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requerirUsuario } from "@/lib/auth";
import { db } from "@/lib/supabase";

function resultado(tipo: string): never {
  revalidatePath("/areas/sistemas");
  redirect(`/areas/sistemas?proyectos_guardado=${encodeURIComponent(tipo)}`);
}

function errorFormulario(mensaje: string): never {
  redirect(`/areas/sistemas?proyectos_error=${encodeURIComponent(mensaje)}`);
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

function fechaValida(fecha: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const valor = new Date(`${fecha}T00:00:00.000Z`);
  return !Number.isNaN(valor.getTime()) && valor.toISOString().slice(0, 10) === fecha;
}

export async function crearProyecto(formData: FormData) {
  const usuario = await requerirSistemas();
  const nombre = texto(formData, "nombre", 120);
  const responsable = texto(formData, "responsable", 120);
  const fechaInicio = texto(formData, "fecha_inicio", 10);
  const fechaFin = texto(formData, "fecha_fin", 10);

  if (nombre.length < 2 || responsable.length < 2) errorFormulario("Completa el nombre del proyecto y su responsable.");
  if (!fechaValida(fechaInicio) || !fechaValida(fechaFin) || fechaFin < fechaInicio) {
    errorFormulario("Las fechas del proyecto no son válidas.");
  }

  const { error } = await db().from("proyectos").insert({
    nombre,
    responsable,
    fecha_inicio: fechaInicio,
    fecha_fin: fechaFin,
    creado_por: usuario.id,
  });
  if (error) errorFormulario("No se pudo guardar el proyecto.");
  resultado("proyecto");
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
  resultado("actividad");
}

export async function actualizarAvance(formData: FormData) {
  await requerirSistemas();
  const actividadId = texto(formData, "actividad_id", 36);
  const avanceTexto = texto(formData, "avance", 3);
  const avance = Number(avanceTexto);

  if (!actividadId || !/^\d{1,3}$/.test(avanceTexto) || !Number.isInteger(avance) || avance < 0 || avance > 100) {
    errorFormulario("El avance debe ser un número entero entre 0 y 100.");
  }

  const { error } = await db()
    .from("proyecto_actividades")
    .update({ avance, actualizado_en: new Date().toISOString() })
    .eq("id", actividadId);
  if (error) errorFormulario("No se pudo actualizar el avance.");
  resultado("avance");
}
