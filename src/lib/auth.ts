import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./supabase";
import { catalogoCompleto } from "./catalogo";
import { negocioValido } from "./empresa-cliente";
import { EMPRESA_COOKIE, SESSION_COOKIE, leerSesion } from "./session";
import type { UsuarioSesion } from "./permisos";

/** Usuario autenticado (verificado contra la base de datos en cada request). */
export const usuarioActual = cache(async (): Promise<UsuarioSesion | null> => {
  const store = await cookies();
  const sesion = await leerSesion(store.get(SESSION_COOKIE)?.value);
  if (!sesion) return null;
  const campos = "id, usuario, nombre, cargo, rol, area_id, activo";
  const leer = (c: string) => db().from("usuarios").select(c).eq("id", sesion.uid).maybeSingle();
  let r = await leer(`${campos}, negocios`);
  // Solo si la columna aún no existe (antes de database/27_usuarios_negocios.sql); otro error no da acceso
  if (r.error?.code === "42703") r = await leer(campos);
  const data = r.data as unknown as (UsuarioSesion & { activo: boolean }) | null;
  if (!data || !data.activo) return null;
  return {
    id: data.id,
    usuario: data.usuario,
    nombre: data.nombre,
    cargo: data.cargo,
    rol: data.rol,
    area_id: data.area_id,
    negocios: data.negocios ?? null,
  };
});

export async function requerirUsuario() {
  const u = await usuarioActual();
  if (!u) redirect("/login");
  return u;
}

/** Negocio activo (slug): el elegido en el selector o, si no es de los suyos, el primero que lleva el usuario. */
export const empresaSeleccionada = cache(async () => {
  const [store, u] = await Promise.all([cookies(), usuarioActual()]);
  const elegido = negocioValido(store.get(EMPRESA_COOKIE)?.value);
  if (!u?.negocios) return elegido;
  const suyos = (await catalogoCompleto()).empresas.filter((e) => u.negocios!.includes(e.id));
  return suyos.some((e) => e.slug === elegido) ? elegido : (suyos[0]?.slug ?? elegido);
});
