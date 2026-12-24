"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo } from "@/lib/data";
import { db } from "@/lib/supabase";
import { puedeValidar } from "@/lib/permisos";

export type DecisionValidacion = "validar" | "observar" | "reabrir";

export async function decidirRegistro(registroId: string, decision: DecisionValidacion, motivo: string) {
  const u = await requerirUsuario();
  if (!puedeValidar(u)) return { ok: false, error: "Solo Administración puede validar cierres." };

  const s = db();
  const { data: reg } = await s.from("registros").select("id, estado, empresa_id, area_id").eq("id", registroId).maybeSingle();
  const cat = await obtenerCatalogo();
  // Solo cierres de sus negocios y de las áreas a su cargo
  if (!reg || !cat.empresas.some((e) => e.id === reg.empresa_id) || !cat.areas.some((a) => a.id === reg.area_id)) return { ok: false, error: "Registro no encontrado." };

  const texto = (motivo ?? "").trim().slice(0, 600);
  let cambios: Record<string, unknown>;

  if (decision === "validar") {
    if (reg.estado !== "enviado") return { ok: false, error: "Solo se validan registros enviados." };
    cambios = { estado: "validado", validado_por: u.id, validado_en: new Date().toISOString(), observacion: null };
  } else if (decision === "observar") {
    if (reg.estado !== "enviado") return { ok: false, error: "Solo se observan registros enviados." };
    if (!texto) return { ok: false, error: "Indica la observación para el área." };
    cambios = { estado: "observado", observacion: texto };
  } else {
    if (reg.estado !== "validado") return { ok: false, error: "Solo se reabren registros validados." };
    if (!texto) return { ok: false, error: "Indica el motivo de la reapertura." };
    cambios = { estado: "observado", observacion: texto, validado_por: null, validado_en: null };
  }

  const { error } = await s.from("registros").update({ ...cambios, actualizado_por: u.id }).eq("id", registroId);
  if (error) return { ok: false, error: "No se pudo actualizar el registro." };

  await s.from("auditoria").insert({
    registro_id: registroId,
    usuario_id: u.id,
    accion: decision === "validar" ? "validado" : decision === "observar" ? "observado" : "reabierto",
    detalle: texto ? { motivo: texto } : null,
  });

  revalidatePath("/", "layout");
  updateTag("datos-kpis");
  return { ok: true };
}
