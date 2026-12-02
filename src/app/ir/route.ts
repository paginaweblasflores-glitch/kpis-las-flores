import { NextResponse, type NextRequest } from "next/server";
import { negocioValido } from "@/lib/empresa-cliente";
import { EMPRESA_COOKIE, opcionesCookie } from "@/lib/session";

/**
 * Cambia el negocio activo y redirige. Permite que un enlace (p. ej. un aviso)
 * lleve a una empresa concreta sin duplicar el selector del menú.
 *   /ir?empresa=umaru&to=/registrar?anio=2026&mes=10
 */
export function GET(req: NextRequest) {
  const empresa = negocioValido(req.nextUrl.searchParams.get("empresa") ?? undefined);
  const to = req.nextUrl.searchParams.get("to") ?? "/";
  const destino = to.startsWith("/") && !to.startsWith("//") ? to : "/";
  const res = NextResponse.redirect(new URL(destino, req.nextUrl));
  if (/^[a-z0-9-]{1,40}$/.test(empresa)) {
    res.cookies.set(EMPRESA_COOKIE, empresa, { ...opcionesCookie, httpOnly: false, maxAge: 60 * 60 * 24 * 365 });
  }
  return res;
}
