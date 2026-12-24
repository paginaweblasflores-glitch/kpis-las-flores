import { fmtFecha } from "./format";
import { db } from "./supabase";

/** Mensaje de la conversación de un indicador en un negocio (database/31_comentarios_gerencia.sql). */
export interface Comentario {
  id: string;
  empresa_id: number;
  indicador_id: number;
  de_gerencia: boolean;
  /** «conforme»: Gerencia da por atendido lo que comentó */
  tipo: "comentario" | "conforme";
  texto: string;
  autor: string;
  /** Fecha y hora ya escritas: el navegador las formatea con otro espacio y la página se redibujaría */
  fecha: string;
}

/** Comentarios de un área, del más antiguo al más nuevo. null: falta ejecutar el script 31 (no se muestra nada). */
export async function comentariosDe(areaId: number, empresas: number[]): Promise<Comentario[] | null> {
  const { data, error } = await db()
    .from("comentarios_indicador")
    .select("id, empresa_id, indicador_id, de_gerencia, tipo, texto, creado_en, usuario:usuarios(nombre)")
    .eq("area_id", areaId)
    .in("empresa_id", empresas)
    .order("creado_en", { ascending: false })
    .limit(1000);
  if (error) return null;
  return data
    .map(({ usuario, creado_en, ...c }) => ({ ...c, fecha: fmtFecha(creado_en, true), autor: (usuario as unknown as { nombre: string } | null)?.nombre ?? (c.de_gerencia ? "Gerencia" : "Área") }) as Comentario)
    .reverse();
}

/** De una lista del más nuevo al más antiguo, el último mensaje de cada conversación que espera a este lado. */
export function porResponder<T extends Pick<Comentario, "empresa_id" | "indicador_id" | "de_gerencia">>(recientes: T[], soyGerencia: boolean): T[] {
  const vistas = new Set<string>();
  return recientes.filter((c) => {
    const k = `${c.empresa_id}|${c.indicador_id}`;
    if (vistas.has(k)) return false;
    vistas.add(k);
    return c.de_gerencia !== soyGerencia;
  });
}
