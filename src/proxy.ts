import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, leerSesion } from "@/lib/session";

/** Comprobación optimista de sesión: la autorización real se hace en el servidor. */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const sesion = await leerSesion(req.cookies.get(SESSION_COOKIE)?.value).catch(() => null);
  const esLogin = pathname === "/login";

  if (!sesion && !esLogin) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|logos|favicon.ico|manifest.webmanifest|sw.js|sin-conexion.html|.*\\.(?:png|jpg|svg|webp|ico)$).*)"],
};
