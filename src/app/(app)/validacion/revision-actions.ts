"use server";

import { requerirUsuario } from "@/lib/auth";
import { catalogoCompleto } from "@/lib/catalogo";
import { VISTA, alcanceRevision, filtroAlcance, type MovimientoRevision } from "@/lib/revision";
import { db } from "@/lib/supabase";

/** Acepta uno o varios registros, u observa uno con su motivo. «version» es la que se vio en pantalla. */
export async function revisarRegistros(
  vistos: { id: string; version: string }[],
  decision: "validado" | "observado",
  motivo = "",
): Promise<{ ok: boolean; error?: string }> {
  const u = await requerirUsuario();
  const alcance = await alcanceRevision(u);
  if (!alcance.length) return { ok: false, error: "Solo Administración puede validar los registros." };
  if (!Array.isArray(vistos) || !vistos.length || vistos.length > 200 || (decision !== "validado" && decision !== "observado")) return { ok: false, error: "Elige los registros." };
  const texto = String(motivo ?? "").trim().slice(0, 600);
  if (decision === "observado" && !texto) return { ok: false, error: "Escribe qué debe corregir el área." };

  const s = db();
  const { data, error } = await s
    .from(VISTA)
    .select("id, empresa_id, indicador_id, fecha, actualizado_en")
    .in("id", vistos.map((x) => x.id))
    .or(filtroAlcance(alcance));
  if (error) return { ok: false, error: "No se pudo leer los registros. Inténtalo nuevamente." };
  const version = new Map(vistos.map((x) => [x.id, x.version]));
  const filas = (data as MovimientoRevision[]).filter((m) => version.get(m.id) === m.actualizado_en);
  // Si el área corrigió o borró algo mientras se revisaba, no se acepta a ciegas
  if (filas.length !== version.size) return { ok: false, error: "El área cambió algún registro mientras lo revisabas. Ya se actualizó la lista: revísalo de nuevo." };

  const { error: errGuardar } = await s.from("revisiones").upsert(
    filas.map((m) => ({
      movimiento_id: m.id,
      estado: decision,
      motivo: decision === "observado" ? texto : null,
      version: m.actualizado_en,
      revisado_por: u.id,
      revisado_en: new Date().toISOString(),
    })),
    { onConflict: "movimiento_id" },
  );
  if (errGuardar) return { ok: false, error: "No se pudo guardar. Inténtalo nuevamente." };

  const cat = await catalogoCompleto();
  await s.from("auditoria").insert(
    filas.map((m) => ({
      usuario_id: u.id,
      accion: decision === "validado" ? "registro validado" : "registro observado",
      detalle: {
        indicador: cat.indicadores.find((i) => i.id === m.indicador_id)?.nombre,
        empresa: cat.empresas.find((e) => e.id === m.empresa_id)?.nombre,
        fecha: m.fecha,
        ...(decision === "observado" ? { motivo: texto } : {}),
      },
    })),
  );
  return { ok: true };
}
