import { connection } from "next/server";
import { hoyISO } from "@/lib/gc";
import { generarPendientes } from "@/lib/inocuidad/informe";

export const maxDuration = 60;

/**
 * Tarea automática (vercel.json): domingo 00:15 en Perú, apenas termina el sábado, guarda el resumen en PDF
 * de las inspecciones de esa semana. Solo crea lo que falta y no devuelve datos; repetirla no cambia nada.
 */
export async function GET(req: Request) {
  await connection();
  const clave = process.env.CRON_SECRET;
  if (clave && req.headers.get("authorization") !== `Bearer ${clave}`) return new Response(null, { status: 401 });
  try {
    return Response.json({ creados: await generarPendientes(hoyISO()) });
  } catch (e) {
    console.error("Informe semanal:", e);
    return Response.json({ error: "No se pudo generar." }, { status: 500 });
  }
}
