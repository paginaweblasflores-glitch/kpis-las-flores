"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requerirUsuario } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { obtenerCatalogo } from "@/lib/data";
import { puedeRegistrar, puedeVerArea } from "@/lib/permisos";
import { camposFaltantes } from "@/lib/kpi";
import { EVIDENCIAS_BUCKET, EVIDENCIAS_PREFIX, MAX_EVIDENCIA_BYTES, MAX_EVIDENCIAS, esArchivoDeArea, esEvidenciaValida, partirEvidencias, tipoPorNombre } from "@/lib/evidencia";
import type { Valores } from "@/lib/types";

export interface BloqueEntrada {
  valores: Valores;
  evidencia: string;
  nota: string;
}

export interface EntradaRegistro {
  empresaId: number;
  areaId: number;
  anio: number;
  mes: number;
  responsable: string;
  bloques: Record<number, BloqueEntrada>;
  enviar: boolean;
}

export interface ResultadoAccion {
  ok: boolean;
  error?: string;
  mensaje?: string;
}

/** Comprueba la firma real del archivo (no solo la extensión). */
function firmaValida(bytes: Uint8Array, mime: string) {
  const empieza = (...b: number[]) => b.every((v, k) => bytes[k] === v);
  switch (mime) {
    case "application/pdf":
      return new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.length, 1024))).includes("%PDF-");
    case "image/jpeg":
      return empieza(0xff, 0xd8, 0xff);
    case "image/png":
      return empieza(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "image/webp":
      return new TextDecoder().decode(bytes.subarray(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.subarray(8, 12)) === "WEBP";
    case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
      return empieza(0x50, 0x4b, 0x03, 0x04);
    case "application/vnd.ms-excel":
      return empieza(0xd0, 0xcf, 0x11, 0xe0);
    default:
      return false;
  }
}

/** Sube un archivo de evidencia (PDF, imagen JPG, PNG, WebP o Excel) al almacenamiento privado. */
export async function subirEvidencia(formData: FormData): Promise<{ ok: boolean; ruta?: string; error?: string }> {
  const u = await requerirUsuario();
  const areaId = Number(formData.get("areaId"));
  const archivo = formData.get("archivo");
  if (!Number.isInteger(areaId) || !puedeRegistrar(u, areaId)) {
    return { ok: false, error: "Solo puedes cargar evidencia para tu área." };
  }
  if (!(archivo instanceof File)) return { ok: false, error: "Selecciona un archivo." };
  if (archivo.size === 0 || archivo.size > MAX_EVIDENCIA_BYTES) {
    return { ok: false, error: "El archivo no puede estar vacío y debe pesar como máximo 20 MB." };
  }
  const tipo = tipoPorNombre(archivo.name);
  if (!tipo || (archivo.type && archivo.type !== tipo.mime)) {
    return { ok: false, error: "Solo se permiten PDF, imágenes JPG, PNG o WebP, o Excel donde se pide." };
  }
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  if (!firmaValida(bytes, tipo.mime)) {
    return { ok: false, error: tipo.tipo === "pdf" ? "El archivo no es un PDF válido." : tipo.tipo === "excel" ? "El archivo no es un Excel válido." : "El archivo no es una imagen válida." };
  }

  const nombre = archivo.name.replace(/^.*[\\/]/, "").replace(/[^a-zA-Z0-9._-]/g, "_");
  const ruta = `${EVIDENCIAS_PREFIX}${areaId}/${crypto.randomUUID()}/${nombre || `evidencia${tipo.ext[0]}`}`;
  const { error } = await db().storage.from(EVIDENCIAS_BUCKET).upload(ruta, bytes, { contentType: tipo.mime, upsert: false });
  if (error) {
    return {
      ok: false,
      error: /mime|type/i.test(error.message)
        ? "El almacenamiento aún no acepta este tipo de archivo: ejecuta database/09_evidencias_imagenes.sql."
        : "No se pudo guardar el archivo. Inténtalo nuevamente.",
    };
  }
  return { ok: true, ruta };
}

export async function guardarRegistro(entrada: EntradaRegistro): Promise<ResultadoAccion> {
  const u = await requerirUsuario();
  if (!puedeRegistrar(u, entrada.areaId)) return { ok: false, error: "Solo puedes registrar datos de tu área." };

  const { empresaId, areaId, anio, mes } = entrada;
  if (!Number.isInteger(anio) || !Number.isInteger(mes) || mes < 1 || mes > 12) return { ok: false, error: "Periodo no válido." };

  // No se permite registrar meses futuros
  const ahora = new Date();
  if (anio * 12 + mes > ahora.getFullYear() * 12 + ahora.getMonth() + 1) return { ok: false, error: "No se pueden registrar meses futuros." };

  const cat = await obtenerCatalogo();
  if (!cat.empresas.some((e) => e.id === empresaId)) return { ok: false, error: "Empresa no válida." };
  const inds = cat.indicadores.filter((i) => i.area_id === areaId);

  // Normaliza y valida valores
  const limpios: Record<number, BloqueEntrada> = {};
  const errores: string[] = [];
  for (const ind of inds) {
    const b = entrada.bloques[ind.id] ?? { valores: {}, evidencia: "", nota: "" };
    const v: Valores = {};
    for (const c of ind.campos) {
      const raw = b.valores?.[c.key];
      if (raw === null || raw === undefined || (typeof raw === "number" && Number.isNaN(raw))) {
        v[c.key] = null;
        continue;
      }
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0) {
        errores.push(`${ind.nombre}: «${c.label}» debe ser un número mayor o igual a 0.`);
        continue;
      }
      if (c.unidad === "rating" && n > 5) errores.push(`${ind.nombre}: la calificación debe estar entre 0 y 5.`);
      if (c.unidad === "posicion" && (n < 1 || !Number.isInteger(n))) errores.push(`${ind.nombre}: la posición debe ser un entero desde 1.`);
      if (c.unidad === "numero" && !Number.isInteger(n)) errores.push(`${ind.nombre}: «${c.label}» debe ser un número entero.`);
      v[c.key] = Math.round(n * 100) / 100;
    }
    // logrado no puede superar el total (salvo presupuesto)
    if (ind.calculo === "ratio" && !ind.permite_exceso) {
      const grupos = new Map<string, { num?: number | null; den?: number | null }>();
      for (const c of ind.campos) {
        const g = grupos.get(c.grupo ?? "") ?? {};
        if (c.rol === "num") g.num = v[c.key];
        if (c.rol === "den") g.den = v[c.key];
        grupos.set(c.grupo ?? "", g);
      }
      for (const [g, x] of grupos) {
        if (typeof x.num === "number" && typeof x.den === "number" && x.num > x.den) {
          errores.push(`${ind.nombre}${g ? ` (${g})` : ""}: el valor logrado no puede ser mayor que el total.`);
        }
      }
    }
    if (ind.calculo === "rating" && typeof v.total === "number" && typeof v.posicion === "number" && v.posicion > v.total) {
      errores.push(`${ind.nombre}: la posición no puede ser mayor que el total de locales.`);
    }
    const entradas = partirEvidencias(b.evidencia);
    if (entradas.length > MAX_EVIDENCIAS) errores.push(`${ind.nombre}: máximo ${MAX_EVIDENCIAS} evidencias.`);
    const invalidas = entradas.filter((x) => !esEvidenciaValida(x, areaId));
    if (invalidas.length) errores.push(`${ind.nombre}: cada evidencia debe ser un archivo cargado (PDF o imagen) o un enlace que empiece con https://.`);
    limpios[ind.id] = { valores: v, evidencia: entradas.slice(0, MAX_EVIDENCIAS).join("\n"), nota: (b.nota ?? "").trim().slice(0, 600) };
  }

  const responsable = (entrada.responsable ?? "").trim().slice(0, 120);
  if (entrada.enviar) {
    if (!responsable) errores.push("Define el responsable del área en Configuración.");
    for (const ind of inds) {
      const b = limpios[ind.id];
      const tieneDatos = ind.campos.some((c) => typeof b.valores[c.key] === "number");
      if (tieneDatos && !b.evidencia) errores.push(`${ind.nombre}: agrega al menos una evidencia (archivo o enlace).`);
    }
    const algunDato = inds.some((ind) => ind.campos.some((c) => typeof limpios[ind.id].valores[c.key] === "number"));
    if (!algunDato) errores.push("No hay datos para enviar.");
  }
  if (errores.length) return { ok: false, error: errores.join("\n") };

  const s = db();
  const { data: existente } = await s
    .from("registros")
    .select("*")
    .eq("empresa_id", empresaId)
    .eq("area_id", areaId)
    .eq("anio", anio)
    .eq("mes", mes)
    .maybeSingle();

  if (existente && (existente.estado === "validado" || existente.estado === "enviado")) {
    return {
      ok: false,
      error:
        existente.estado === "validado"
          ? "Este mes ya fue validado. Las cifras aprobadas no se pueden modificar."
          : "Este mes ya fue enviado y está en revisión de Administración.",
    };
  }

  // Valores anteriores para el historial de cambios
  let anteriores: { indicador_id: number; valores: Valores; evidencia: string | null }[] = [];
  if (existente) {
    const { data } = await s.from("registro_valores").select("indicador_id, valores, evidencia").eq("registro_id", existente.id);
    anteriores = data ?? [];
  }

  const nuevoEstado = entrada.enviar ? "enviado" : existente?.estado === "observado" ? "observado" : "borrador";
  const cabecera = {
    empresa_id: empresaId,
    area_id: areaId,
    anio,
    mes,
    estado: nuevoEstado,
    responsable: responsable || null,
    fecha_envio: entrada.enviar ? new Date().toISOString() : existente?.fecha_envio ?? null,
    actualizado_por: u.id,
    ...(entrada.enviar ? { observacion: null } : {}),
    ...(existente ? {} : { creado_por: u.id }),
  };

  // Primero los valores (con el registro aún editable), luego el estado.
  let registroId = existente?.id as string | undefined;
  if (!registroId) {
    const { data, error } = await s
      .from("registros")
      .insert({ ...cabecera, estado: "borrador" })
      .select("id")
      .single();
    if (error) return { ok: false, error: "No se pudo crear el registro." };
    registroId = data.id;
  }

  const filas = inds.map((ind) => ({
    registro_id: registroId!,
    indicador_id: ind.id,
    valores: limpios[ind.id].valores,
    evidencia: limpios[ind.id].evidencia || null,
    nota: limpios[ind.id].nota || null,
  }));
  const { error: errVal } = await s.from("registro_valores").upsert(filas, { onConflict: "registro_id,indicador_id" });
  if (errVal) return { ok: false, error: "No se pudieron guardar los valores." };

  const { error: errCab } = await s.from("registros").update(cabecera).eq("id", registroId);
  if (errCab) return { ok: false, error: "No se pudo actualizar el registro." };

  // Historial de cambios
  const cambios: { indicador: string; campo: string; antes: number | null; despues: number | null }[] = [];
  for (const ind of inds) {
    const prev = anteriores.find((a) => a.indicador_id === ind.id)?.valores ?? {};
    for (const c of ind.campos) {
      const a = prev[c.key] ?? null;
      const d = limpios[ind.id].valores[c.key] ?? null;
      if (a !== d) cambios.push({ indicador: ind.nombre, campo: `${c.grupo ? c.grupo + " · " : ""}${c.label}`, antes: a, despues: d });
    }
  }
  await s.from("auditoria").insert({
    registro_id: registroId,
    usuario_id: u.id,
    accion: entrada.enviar ? "enviado" : existente ? "guardado" : "creado",
    detalle: { cambios, pendientes: inds.filter((i) => camposFaltantes(i, limpios[i.id].valores).length > 0).map((i) => i.nombre) },
  });

  revalidatePath("/", "layout");
  updateTag("datos-kpis");
  return {
    ok: true,
    mensaje: entrada.enviar ? "Reporte enviado a validación de Administración." : "Borrador guardado correctamente.",
  };
}

/** Guarda la persona designada para llenar los datos del área (queda en la cuenta). */
export async function guardarResponsable(nombre: string): Promise<ResultadoAccion> {
  const u = await requerirUsuario();
  if (!puedeRegistrar(u)) return { ok: false, error: "Tu cuenta no registra datos de un área." };
  const limpio = (nombre ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  if (limpio.length < 3) return { ok: false, error: "Escribe el nombre y apellido del responsable." };
  const s = db();
  const { data: previo } = await s.from("usuarios").select("responsable").eq("id", u.id).maybeSingle();
  const { error } = await s.from("usuarios").update({ responsable: limpio, actualizado_en: new Date().toISOString() }).eq("id", u.id);
  if (error) {
    return {
      ok: false,
      error: error.message?.includes("responsable")
        ? "Falta ejecutar database/05_responsable.sql en Supabase."
        : "No se pudo guardar el responsable.",
    };
  }
  await s.from("auditoria").insert({
    usuario_id: u.id,
    accion: "responsable",
    detalle: { antes: previo?.responsable ?? null, despues: limpio },
  });
  revalidatePath("/registrar");
  revalidatePath("/configuracion");
  updateTag("responsables"); // se ve de inmediato en el panel del área y de Gerencia
  return { ok: true, mensaje: "Responsable guardado." };
}

/** Enlaces temporales (1 h) para ver fotos ya subidas sin salir de la página; solo de áreas que el usuario puede ver. */
export async function verEvidencias(rutas: string[]): Promise<Record<string, string>> {
  const u = await requerirUsuario();
  const { areas } = await obtenerCatalogo();
  const propias = [...new Set(rutas)].slice(0, 30).filter((r) => {
    const area = Number(r.split("/")[1]);
    return puedeVerArea(u, area) && areas.some((a) => a.id === area) && esArchivoDeArea(r, area);
  });
  if (!propias.length) return {};
  const { data } = await db().storage.from(EVIDENCIAS_BUCKET).createSignedUrls(propias, 3600);
  return Object.fromEntries((data ?? []).flatMap((d) => (d.path && d.signedUrl && !d.error ? [[d.path, d.signedUrl]] : [])));
}

/**
 * Borra del almacenamiento una foto o PDF que el usuario quitó con la ✕.
 * Solo si es de su área y ningún registro guardado (diario o mensual) la usa;
 * si ya forma parte de un registro, se conserva hasta que se guarde el cambio.
 */
export async function descartarEvidencia(ruta: string): Promise<{ ok: boolean }> {
  const u = await requerirUsuario();
  if (!u.area_id || !puedeRegistrar(u, u.area_id) || !esArchivoDeArea(ruta, u.area_id)) return { ok: false };
  // Forma exacta de las rutas que crea subirEvidencia: evidencias/<área>/<uuid>/<nombre limpio>
  if (!/^evidencias\/\d+\/[0-9a-f-]{36}\/[A-Za-z0-9._-]+$/.test(ruta) || ruta.includes("..")) return { ok: false };
  const s = db();
  // La ruta ya pasó esArchivoDeArea: solo letras, números, «.», «_», «-» y «/», sin comodines peligrosos
  const patron = `%${ruta}%`;
  const [enDiario, enMensual] = await Promise.all([
    s.from("movimientos").select("id", { count: "exact", head: true }).ilike("evidencia", patron),
    s.from("registro_valores").select("registro_id", { count: "exact", head: true }).ilike("evidencia", patron),
  ]);
  // Ante cualquier duda (error al consultar), no se borra
  if (enDiario.error || enMensual.error || (enDiario.count ?? 0) > 0 || (enMensual.count ?? 0) > 0) return { ok: false };
  const { error } = await s.storage.from(EVIDENCIAS_BUCKET).remove([ruta]);
  return { ok: !error };
}
