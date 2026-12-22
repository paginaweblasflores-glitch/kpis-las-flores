"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requerirUsuario } from "@/lib/auth";
import { errorClave } from "@/lib/clave";
import { obtenerCatalogo } from "@/lib/data";
import { db } from "@/lib/supabase";
import { gestionaMetas, gestionaUsuarios } from "@/lib/permisos";
import type { Rol } from "@/lib/types";

export interface Respuesta {
  ok: boolean;
  error?: string;
  mensaje?: string;
}

/** Cada usuario cambia su propia contraseña. Solo la suya: el usuario sale de la sesión. */
export async function cambiarMiClave(d: { actual: string; nueva: string; repetir: string }): Promise<Respuesta> {
  const u = await requerirUsuario();
  const actual = String(d?.actual ?? "");
  const nueva = String(d?.nueva ?? "");
  if (!actual) return { ok: false, error: "Escribe tu contraseña actual." };
  const err = errorClave(nueva);
  if (err) return { ok: false, error: err };
  if (nueva !== d.repetir) return { ok: false, error: "Las contraseñas nuevas no coinciden." };
  if (nueva === actual) return { ok: false, error: "La contraseña nueva debe ser distinta de la actual." };

  const s = db();
  const { data: correcta, error: e1 } = await s.rpc("fn_verificar_password", { p_usuario_id: u.id, p_password: actual });
  if (e1) return { ok: false, error: "No se pudo conectar con la base de datos." };
  if (correcta !== true) return { ok: false, error: "La contraseña actual no es correcta." };
  const { error: e2 } = await s.rpc("fn_cambiar_password", { p_usuario_id: u.id, p_password: nueva });
  if (e2) return { ok: false, error: "No se pudo cambiar la contraseña." };
  await s.from("auditoria").insert({ usuario_id: u.id, accion: "usuario", detalle: { evento: "cambió su contraseña", usuario: u.usuario } });
  return { ok: true };
}

const FALTA_SQL = "Falta ejecutar database/27_usuarios_negocios.sql en Supabase.";

export interface DatosUsuario {
  id?: string;
  usuario: string;
  nombre: string;
  cargo: string;
  rol: Rol;
  area_id: number | null;
  /** null = los tres negocios */
  negocios: number[] | null;
  activo: boolean;
  password?: string;
}

export async function guardarUsuario(d: DatosUsuario): Promise<Respuesta> {
  const u = await requerirUsuario();
  if (!gestionaUsuarios(u)) return { ok: false, error: "Solo Sistemas administra usuarios." };
  const usuario = d.usuario.trim();
  const nombre = d.nombre.trim();
  if (!usuario || !nombre) return { ok: false, error: "Usuario y nombre son obligatorios." };
  if (d.rol !== "gerencia" && !d.area_id) return { ok: false, error: "Asigna un área al usuario." };
  if (d.id === u.id && (!d.activo || d.rol !== "sistemas")) return { ok: false, error: "No puedes desactivarte ni quitarte el rol de Sistemas." };

  // Gerencia y Sistemas siempre llevan todos los negocios
  const cat = await obtenerCatalogo();
  const elegidos = d.negocios && cat.empresas.map((e) => e.id).filter((id) => d.negocios!.includes(id));
  if (elegidos && !elegidos.length) return { ok: false, error: "Elige al menos un negocio." };
  const todos = !elegidos || elegidos.length === cat.empresas.length || d.rol === "gerencia" || d.rol === "sistemas";

  const s = db();
  const base = {
    negocios: todos ? null : elegidos,
    usuario,
    nombre,
    cargo: d.cargo.trim() || null,
    rol: d.rol,
    area_id: d.rol === "gerencia" ? null : d.area_id,
    activo: d.activo,
    actualizado_en: new Date().toISOString(),
  };

  if (d.id) {
    const { error } = await s.from("usuarios").update(base).eq("id", d.id);
    if (error) return { ok: false, error: error.code === "23505" ? "Ese nombre de usuario ya existe." : /negocios/.test(error.message) ? FALTA_SQL : "No se pudo guardar." };
    if (d.password) {
      const err = errorClave(d.password);
      if (err) return { ok: false, error: err };
      await s.rpc("fn_cambiar_password", { p_usuario_id: d.id, p_password: d.password });
    }
  } else {
    const err = errorClave(d.password ?? "");
    if (err) return { ok: false, error: err };
    const { data: hash } = await s.rpc("fn_hash_password", { p_password: d.password });
    const { error } = await s.from("usuarios").insert({ ...base, password_hash: hash });
    if (error) return { ok: false, error: error.code === "23505" ? "Ese nombre de usuario ya existe." : /negocios/.test(error.message) ? FALTA_SQL : "No se pudo crear el usuario." };
  }

  await s.from("auditoria").insert({
    usuario_id: u.id,
    accion: "usuario",
    detalle: { evento: d.id ? "usuario actualizado" : "usuario creado", usuario, password_restablecida: Boolean(d.id && d.password) },
  });
  updateTag("usuarios-login"); // lista del inicio de sesión
  updateTag("responsables");
  revalidatePath("/configuracion");
  return { ok: true, mensaje: d.id ? "Usuario actualizado." : "Usuario creado." };
}

export interface DatosMeta {
  indicador_id: number;
  operador: ">=" | "<=";
  meta: number;
  tolerancia: number;
  activo: boolean;
}

export async function guardarMeta(d: DatosMeta): Promise<Respuesta> {
  const u = await requerirUsuario();
  if (!gestionaMetas(u)) return { ok: false, error: "Solo Gerencia aprueba metas." };
  if (!Number.isFinite(d.meta) || !Number.isFinite(d.tolerancia) || d.tolerancia < 0) return { ok: false, error: "Valores no válidos." };
  const s = db();
  const { data: actual } = await s.from("metas").select("id, activo").eq("indicador_id", d.indicador_id).is("empresa_id", null).maybeSingle();
  const fila = {
    indicador_id: d.indicador_id,
    empresa_id: null,
    operador: d.operador,
    meta: d.meta,
    tolerancia: d.tolerancia,
    activo: d.activo,
    ...(d.activo ? { aprobado_por: u.id, aprobado_en: new Date().toISOString() } : {}),
  };
  const { error } = actual ? await s.from("metas").update(fila).eq("id", actual.id) : await s.from("metas").insert(fila);
  if (error) return { ok: false, error: "No se pudo guardar la meta." };
  await s.from("auditoria").insert({ usuario_id: u.id, accion: "meta", detalle: { ...fila, aprobado_por: undefined } });
  updateTag("catalogo-kpis"); // las metas viven en el catálogo cacheado
  revalidatePath("/", "layout");
  return { ok: true, mensaje: d.activo ? "Meta aprobada y semáforo activo." : "Meta guardada (semáforo inactivo)." };
}
