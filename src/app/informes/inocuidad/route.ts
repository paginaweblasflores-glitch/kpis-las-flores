import { requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo } from "@/lib/data";
import { hoyISO } from "@/lib/gc";
import { pdfSemana } from "@/lib/inocuidad/informe";
import { PRIMER_SABADO, sabadoDe } from "@/lib/inocuidad/semana-informe";
import { SLUG } from "@/lib/inocuidad/servidor";
import { puedeVerArea } from "@/lib/permisos";

export const maxDuration = 60;

/** Descarga el informe semanal: /informes/inocuidad?negocio=las-flores&semana=2026-12-19 (sábado en que termina). */
export async function GET(req: Request) {
  const [u, cat] = await Promise.all([requerirUsuario(), obtenerCatalogo()]);
  const sp = new URL(req.url).searchParams;
  const area = cat.areas.find((a) => a.slug === SLUG);
  const empresa = cat.empresas.find((e) => e.slug === sp.get("negocio"));
  const semana = sp.get("semana") ?? "";
  const hoy = hoyISO();
  if (!area || !puedeVerArea(u, area.id)) return new Response("No tienes acceso a este informe.", { status: 403 });
  if (!empresa || !/^\d{4}-\d{2}-\d{2}$/.test(semana) || Number.isNaN(Date.parse(semana)) || sabadoDe(semana) !== semana || semana < PRIMER_SABADO || semana > sabadoDe(hoy)) return new Response("Informe no encontrado.", { status: 404 });
  const pdf = await pdfSemana(empresa, semana, hoy);
  return new Response(pdf as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Informe-semanal-Inocuidad-${empresa.slug}-${semana}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
