"use server";

import { requerirUsuario } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { obtenerCatalogo, obtenerDataset } from "@/lib/data";
import { alcance, calcularAlertas, TIPO_ALERTA_LABEL } from "@/lib/alertas";
import { periodoLabel, periodoPorDefecto } from "@/lib/format";
import { hoyLima } from "@/lib/diario";
import { recordatoriosInocuidad } from "@/lib/inocuidad/avisos";

export interface AvisoItem {
  clave: string;
  tipo: string;
  severidad: "alta" | "media" | "baja";
  titulo: string;
  detalle: string;
  empresa: string;
  area: string;
  href: string;
  /** Aún no lo vio (abrió la campana) */
  nuevo: boolean;
}

export interface Avisos {
  periodo: string;
  items: AvisoItem[];
  nuevos: number;
}

/** Lee qué avisos ya vio/abrió el usuario. Si la tabla aún no existe, se tratan todos como nuevos. */
async function vistosDe(usuarioId: string) {
  const { data, error } = await db().from("avisos_vistos").select("clave, abierto_en").eq("usuario_id", usuarioId);
  if (error) return new Map<string, string | null>();
  return new Map((data ?? []).map((v) => [v.clave as string, v.abierto_en as string | null]));
}

/**
 * Avisos del mes cerrado para la campana. Se pide desde el navegador DESPUÉS de mostrar la página
 * (nunca en el layout), y usa los datos en caché: no frena la navegación.
 */
export async function obtenerAvisos(): Promise<Avisos> {
  const u = await requerirUsuario();
  const catalogo = obtenerCatalogo();
  const [cat, ds, dsPropio, vistos, modulo] = await Promise.all([
    catalogo,
    obtenerDataset(),
    u.rol !== "gerencia" && u.area_id ? obtenerDataset(true, u.area_id) : Promise.resolve(null),
    vistosDe(u.id),
    // Recordatorios del módulo de Inocuidad (actividades, inspección, vencimientos, uniformes)
    catalogo.then((c) => recordatoriosInocuidad(u, c, hoyLima())).catch(() => []),
  ]);
  const { anio, mes } = periodoPorDefecto();
  const { empresas, areas } = alcance(u, cat, "global");

  const items: AvisoItem[] = calcularAlertas(cat, ds, dsPropio, u, empresas, areas, anio, mes)
    .filter((a) => a.severidad !== "baja")
    .filter((a) => !vistos.get(a.clave)) // abierto → ya no se muestra
    .map((a) => ({
      clave: a.clave,
      tipo: TIPO_ALERTA_LABEL[a.tipo],
      severidad: a.severidad,
      titulo: a.titulo,
      detalle: a.detalle,
      empresa: a.empresa.nombre,
      area: a.area.nombre,
      href: a.href,
      nuevo: !vistos.has(a.clave),
    }));
  const area = cat.areas.find((a) => a.slug === "inocuidad")?.nombre ?? "Inocuidad";
  for (const r of modulo)
    if (!vistos.get(r.clave)) items.unshift({ ...r, tipo: "Recordatorio", area, nuevo: !vistos.has(r.clave) });

  return { periodo: periodoLabel(anio, mes), items, nuevos: items.filter((i) => i.nuevo).length };
}

/** Al abrir la campana: los avisos pasan a «vistos» y se apaga el punto rojo. */
export async function marcarAvisosVistos(claves: string[]) {
  const u = await requerirUsuario();
  const filas = claves.slice(0, 500).map((clave) => ({ usuario_id: u.id, clave }));
  if (!filas.length) return;
  await db().from("avisos_vistos").upsert(filas, { onConflict: "usuario_id,clave", ignoreDuplicates: true });
}

/** Al hacer clic en un aviso: se marca como abierto y desaparece de la lista. */
export async function abrirAviso(clave: string) {
  const u = await requerirUsuario();
  await db()
    .from("avisos_vistos")
    .upsert({ usuario_id: u.id, clave, abierto_en: new Date().toISOString() }, { onConflict: "usuario_id,clave" });
}
