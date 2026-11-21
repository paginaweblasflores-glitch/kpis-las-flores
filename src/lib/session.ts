import { SignJWT, jwtVerify } from "jose";
import type { Rol } from "./types";

export const SESSION_COOKIE = "kpi_session";
export const EMPRESA_COOKIE = "kpi_empresa";
const DURACION_HORAS = 10;

export interface SessionPayload {
  uid: string;
  rol: Rol;
  area_id: number | null;
  nombre: string;
  exp?: number;
}

function clave() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("SESSION_SECRET debe tener al menos 32 caracteres (ver archivo .env)");
  }
  return new TextEncoder().encode(secret);
}

export async function firmarSesion(p: SessionPayload) {
  return new SignJWT({ ...p })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DURACION_HORAS}h`)
    .sign(clave());
}

export async function leerSesion(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, clave(), { algorithms: ["HS256"] });
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export const opcionesCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: DURACION_HORAS * 3600,
};
