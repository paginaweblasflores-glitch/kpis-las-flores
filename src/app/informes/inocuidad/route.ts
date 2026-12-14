import { z } from "zod";
import { requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo } from "@/lib/data";
import { hoyISO } from "@/lib/gc";
import { CAMPOS_HOJA, pdfInspeccion, type HojaInforme } from "@/lib/inocuidad/informe";
import { SLUG } from "@/lib/inocuidad/servidor";
import { puedeVerArea } from "@/lib/permisos";
import { db } from "@/lib/supabase";

export const maxDuration = 60;

/** Descarga el resumen semanal de una inspección: /informes/inocuidad?inspeccion=<id> */
export async function GET(req: Request) {
  const [u, cat] = await Promise.all([requerirUsuario(), obtenerCatalogo()]);
  const area = cat.areas.find((a) => a.slug === SLUG);
  if (!area || !puedeVerArea(u, area.id)) return new Response("No tienes acceso a este informe.", { status: 403 });
  const id = z.uuid().safeParse(new URL(req.url).searchParams.get("inspeccion"));
  const { data } = id.success ? await db().from("inocuidad_inspeccion").select(CAMPOS_HOJA).eq("id", id.data).maybeSingle() : { data: null };
  const hoja = data as HojaInforme | null;
  const empresa = hoja && cat.empresas.find((e) => e.id === hoja.empresa_id);
  if (!hoja || !empresa) return new Response("Informe no encontrado.", { status: 404 });
  const pdf = await pdfInspeccion(empresa, hoja, hoyISO());
  return new Response(pdf as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Resumen-Inocuidad-${empresa.slug}-${hoja.desde ?? hoja.semana_inicio}-al-${hoja.fecha_inspeccion}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
