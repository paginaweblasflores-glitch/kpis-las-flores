"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { EMPRESA_DEFECTO } from "@/lib/empresa-cliente";
import { db } from "@/lib/supabase";
import { EMPRESA_COOKIE, SESSION_COOKIE, firmarSesion, opcionesCookie } from "@/lib/session";

export interface EstadoLogin {
  error?: string;
}

export async function iniciarSesion(_prev: EstadoLogin, form: FormData): Promise<EstadoLogin> {
  const usuarioId = String(form.get("usuario") ?? "");
  const password = String(form.get("password") ?? "");
  if (!usuarioId) return { error: "Selecciona tu usuario." };
  if (!password) return { error: "Ingresa tu contraseña." };

  const { data, error } = await db().rpc("fn_login", { p_usuario_id: usuarioId, p_password: password });
  if (error) return { error: "No se pudo conectar con la base de datos." };
  const u = Array.isArray(data) ? data[0] : null;
  if (!u) return { error: "Usuario o contraseña incorrectos." };

  const token = await firmarSesion({ uid: u.id, rol: u.rol, area_id: u.area_id, nombre: u.nombre });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, opcionesCookie);
  if ([undefined, "global"].includes(store.get(EMPRESA_COOKIE)?.value)) {
    store.set(EMPRESA_COOKIE, EMPRESA_DEFECTO, { ...opcionesCookie, httpOnly: false, maxAge: 60 * 60 * 24 * 365 });
  }

  await db().from("auditoria").insert({ usuario_id: u.id, accion: "inicio_sesion", detalle: null });
  redirect("/");
}

export async function cerrarSesion() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/login");
}
