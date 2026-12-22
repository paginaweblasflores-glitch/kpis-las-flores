import { unstable_cache } from "next/cache";
import { db } from "./supabase";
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
