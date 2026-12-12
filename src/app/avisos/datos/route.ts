import { obtenerAvisos } from "@/app/(app)/avisos/actions";

/**
 * Avisos de la campana por GET. Como acción del servidor hacían cola con los botones de guardar
 * y con la navegación; así se piden aparte y no frenan nada.
 */
export async function GET() {
  return Response.json(await obtenerAvisos(), { headers: { "Cache-Control": "private, no-store" } });
}
