import { unstable_cache } from "next/cache";
import { db } from "./supabase";
import { administraAparte, type UsuarioSesion } from "./permisos";
import type { Catalogo, Indicador } from "./types";

/** Los días de publicidad se registran en cada publicidad pagada, no en los seguidores (script 20). */
function sinDiasDePublicidad(i: Indicador): Indicador {
  if (i.codigo !== "seguidores_redes") return i;
  const queda = (c: { key: string }) => !c.key.startsWith("dias_");
  return { ...i, campos: i.campos.filter(queda), captura: i.captura && { ...i.captura, campos: i.captura.campos?.filter(queda) } };
}

async function cargarCatalogo(): Promise<Catalogo> {
  const s = db();
  const [empresas, areas, indicadores, metas] = await Promise.all([
    s.from("empresas").select("*").eq("activo", true).order("orden"),
    s.from("areas").select("*").order("orden"),
    s.from("indicadores").select("*").eq("activo", true).order("area_id").order("orden"),
    s.from("metas").select("*"),
  ]);
  for (const r of [empresas, areas, indicadores, metas]) if (r.error) throw r.error;
  return {
    empresas: empresas.data!,
    areas: areas.data!,
    indicadores: (indicadores.data as Indicador[]).map(sinDiasDePublicidad),
    metas: (metas.data ?? []).map((m) => ({ ...m, meta: Number(m.meta), tolerancia: Number(m.tolerancia) })),
  };
}

/** Todos los negocios y áreas. En páginas y acciones se usa obtenerCatalogo() (lib/data), que da solo lo del usuario. */
export const catalogoCompleto = unstable_cache(cargarCatalogo, ["catalogo-kpis-v8"], { revalidate: 300, tags: ["catalogo-kpis"] });

export type AreaConUsuario = { area_id: number; negocios: number[] };

/** Áreas con un usuario activo que lleva solo algunos negocios («Ventas Umaru», «Producción Las Flores»…). */
export const areasConUsuario = unstable_cache(
  async (): Promise<AreaConUsuario[]> => {
    const { data, error } = await db().from("usuarios").select("area_id, negocios").eq("activo", true).not("negocios", "is", null).not("area_id", "is", null);
    if (error) throw error;
    return data as AreaConUsuario[];
  },
  ["areas-con-usuario"],
  { revalidate: 300, tags: ["responsables"] },
);

/** Lo que le toca a un usuario: sus negocios y las áreas de ellos. */
export function catalogoDe(cat: Catalogo, u: UsuarioSesion, conUsuario: AreaConUsuario[]): Catalogo {
  const suyos = u.negocios;
  if (!suyos) return cat;
  const comparte = (n: number[]) => n.some((x) => suyos.includes(x));
  const empresas = cat.empresas.filter((e) => suyos.includes(e.id));
  const areas = cat.areas.filter((a) => a.id === u.area_id || !a.negocios || comparte(a.negocios));
  if (!administraAparte(u)) return { ...cat, empresas, areas };
  // Sistemas no tiene usuario propio en cada negocio, pero ahí están los proyectos que se le entregan
  const suyas = areas.filter((a) => a.id === u.area_id || a.slug === "sistemas" || conUsuario.some((x) => x.area_id === a.id && comparte(x.negocios)));
  return {
    ...cat,
    empresas,
    areas: suyas,
    indicadores: cat.indicadores.filter((i) => suyas.some((a) => a.id === i.area_id)),
  };
}
