import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./supabase";
import { negocioValido } from "./empresa-cliente";
import { EMPRESA_COOKIE, SESSION_COOKIE, leerSesion } from "./session";
import type { UsuarioSesion } from "./permisos";

/** Usuario autenticado (verificado contra la base de datos en cada request). */
export const usuarioActual = cache(async (): Promise<UsuarioSesion | null> => {
  const store = await cookies();
  const sesion = await leerSesion(store.get(SESSION_COOKIE)?.value);
  if (!sesion) return null;
  const { data } = await db()
    .from("usuarios")
    .select("id, usuario, nombre, cargo, rol, area_id, activo")
    .eq("id", sesion.uid)
    .maybeSingle();
  if (!data || !data.activo) return null;
  return {
    id: data.id,
    usuario: data.usuario,
    nombre: data.nombre,
    cargo: data.cargo,
    rol: data.rol,
    area_id: data.area_id,
  };
});

export async function requerirUsuario() {
  const u = await usuarioActual();
  if (!u) redirect("/login");
  return u;
}

/** Empresa seleccionada en el selector "Negocio" (slug). */
export const empresaSeleccionada = cache(async () => {
  const store = await cookies();
  return negocioValido(store.get(EMPRESA_COOKIE)?.value);
});
