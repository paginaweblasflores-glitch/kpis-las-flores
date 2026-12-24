import { db } from "./supabase";
import { areasConUsuario, catalogoCompleto, type AreaConUsuario } from "./catalogo";
import { administraAparte, type UsuarioSesion } from "./permisos";
import type { Catalogo, EstadoRevision, Movimiento, Revision } from "./types";

/** Vista de database/30_validacion_registros.sql: cada registro con su estado de validación. */
export const VISTA = "movimientos_revision";

/** Registro tal como lo da la vista. «actualizado_en» es la versión que se está revisando. */
export interface MovimientoRevision extends Omit<Movimiento, "revision"> {
  actualizado_en: string;
  revision: EstadoRevision;
  motivo: string | null;
  revisado_por: string | null;
  revisado_en: string | null;
}

export type Alcance = { empresa: number; areas: number[] }[];

/**
 * Qué registros revisa cada quien. Cada negocio y área tiene un solo revisor:
 * - Administración de Hotel Umaru: las áreas con usuario propio del hotel, y Sistemas.
 * - Administración Las Flores: todo lo de sus negocios y lo que Marketing, Logística y las demás áreas sin
 *   usuario en el hotel registran para él.
 * - Gerencia: lo que registra Administración, para que nadie valide lo suyo.
 */
export function alcanceDe(u: UsuarioSesion, cat: Catalogo, conUsuario: AreaConUsuario[]): Alcance {
  if (u.rol !== "gerencia" && u.rol !== "administracion") return [];
  const aparte = administraAparte(u);
  return cat.empresas
    .map((e) => {
      const areas = cat.areas.filter((a) => {
        if (a.negocios && !a.negocios.includes(e.id)) return false;
        if (u.rol === "gerencia" || a.slug === "administracion") return u.rol === "gerencia" && a.slug === "administracion";
        const delNegocio = a.slug === "sistemas" || conUsuario.some((x) => x.area_id === a.id && x.negocios.includes(e.id));
        const suyo = u.negocios === null || u.negocios.includes(e.id);
        return aparte ? suyo && delNegocio : suyo || !delNegocio;
      });
      return { empresa: e.id, areas: areas.map((a) => a.id) };
    })
    .filter((x) => x.areas.length);
}

export async function alcanceRevision(u: UsuarioSesion): Promise<Alcance> {
  const [cat, conUsuario] = await Promise.all([catalogoCompleto(), areasConUsuario()]);
  return alcanceDe(u, cat, conUsuario);
}

/** El alcance como filtro .or() de la consulta. */
export const filtroAlcance = (l: Alcance) => l.map((x) => `and(empresa_id.eq.${x.empresa},area_id.in.(${x.areas.join(",")}))`).join(",");

/** Estado de los registros de un área en un rango. null: falta ejecutar el script 30 (no se muestra nada). */
export async function estadosRevision(areaId: number, empresas: number[], desde: string, hasta: string): Promise<Map<string, Revision> | null> {
  const { data, error } = await db()
    .from(VISTA)
    .select("id, revision, motivo")
    .eq("area_id", areaId)
    .in("empresa_id", empresas)
    .gte("fecha", desde)
    .lte("fecha", hasta)
    .order("fecha", { ascending: false })
    .limit(5000);
  if (error) return null;
  return new Map(data.map((x) => [x.id as string, { estado: x.revision as EstadoRevision, motivo: x.motivo as string | null }]));
}
