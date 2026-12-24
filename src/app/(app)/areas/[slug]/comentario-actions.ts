"use server";

import { requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo } from "@/lib/data";
import { db } from "@/lib/supabase";

/**
 * Gerencia comenta un indicador (o da su conformidad) y el área responde. Cada uno escribe solo donde le toca:
 * el catálogo ya trae únicamente los negocios y áreas del usuario.
 */
export async function comentarIndicador(e: { indicadorId: number; empresaId: number; texto: string; conforme?: boolean }): Promise<{ ok: boolean; error?: string }> {
  const u = await requerirUsuario();
  const cat = await obtenerCatalogo();
  const ind = cat.indicadores.find((i) => i.id === e.indicadorId);
  const empresa = cat.empresas.find((x) => x.id === e.empresaId);
  const area = ind && cat.areas.find((a) => a.id === ind.area_id);
  if (!ind || !empresa || !area || (area.negocios && !area.negocios.includes(empresa.id))) return { ok: false, error: "Indicador no válido." };
  const gerencia = u.rol === "gerencia";
  if (!gerencia && u.area_id !== area.id) return { ok: false, error: "Solo Gerencia y el área del indicador pueden escribir aquí." };
  const conforme = e.conforme === true;
  if (conforme && !gerencia) return { ok: false, error: "Solo Gerencia da la conformidad." };
  const texto = String(e.texto ?? "").trim();
  if (!texto && !conforme) return { ok: false, error: "Escribe el mensaje." };
  if (texto.length > 1000) return { ok: false, error: "El mensaje no puede pasar de 1000 letras." };

  const s = db();
  // El área responde; la conversación la abre Gerencia. La conformidad cierra algo ya conversado.
  if (!gerencia || conforme) {
    const { count, error } = await s.from("comentarios_indicador").select("id", { count: "exact", head: true }).eq("indicador_id", ind.id).eq("empresa_id", empresa.id);
    if (error) return { ok: false, error: "No se pudo enviar. Inténtalo nuevamente." };
    if (!count) return { ok: false, error: "Aún no hay comentarios de Gerencia en este indicador." };
  }
  const { error } = await s.from("comentarios_indicador").insert({
    empresa_id: empresa.id,
    area_id: area.id,
    indicador_id: ind.id,
    usuario_id: u.id,
    de_gerencia: gerencia,
    tipo: conforme ? "conforme" : "comentario",
    texto,
  });
  if (error) return { ok: false, error: "No se pudo enviar. Inténtalo nuevamente." };
  return { ok: true };
}
