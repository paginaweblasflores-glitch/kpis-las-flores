"use server";

import { requerirUsuario } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { obtenerCatalogo, obtenerDataset } from "@/lib/data";
import { alcance, calcularAlertas, TIPO_ALERTA_LABEL } from "@/lib/alertas";
import { periodoLabel, periodoPorDefecto } from "@/lib/format";
import { hoyLima } from "@/lib/diario";
import { catalogoCompleto } from "@/lib/catalogo";
import { INDICADORES_DEL_MODULO } from "@/lib/modulos";
import type { UsuarioSesion } from "@/lib/permisos";
import { porResponder } from "@/lib/comentarios";
import { VISTA, alcanceRevision, filtroAlcance } from "@/lib/revision";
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

/** Validación: a quien valida, cuántos registros le esperan (una vez al día); al área, lo que le observaron. */
async function avisosValidacion(u: UsuarioSesion): Promise<Omit<AvisoItem, "nuevo">[]> {
  const [cat, propio, alcance] = await Promise.all([catalogoCompleto(), obtenerCatalogo(), alcanceRevision(u)]);
  const [porValidar, observados] = await Promise.all([
    alcance.length ? db().from(VISTA).select("id", { count: "exact", head: true }).or(filtroAlcance(alcance)).eq("revision", "pendiente") : null,
    u.area_id
      ? db().from(VISTA).select("id, empresa_id, indicador_id, fecha, motivo, revisado_en").eq("area_id", u.area_id).in("empresa_id", propio.empresas.map((e) => e.id)).eq("revision", "observado").order("revisado_en", { ascending: false }).limit(20)
      : null,
  ]);
  const area = cat.areas.find((a) => a.id === u.area_id);
  const items: Omit<AvisoItem, "nuevo">[] = (observados?.data ?? []).flatMap((m) => {
    const ind = cat.indicadores.find((i) => i.id === m.indicador_id);
    const empresa = cat.empresas.find((e) => e.id === m.empresa_id);
    if (!ind || !empresa || !area) return [];
    // Lo que llena el módulo de Inocuidad se corrige en su módulo: aquí se muestra el registro observado
    const destino = INDICADORES_DEL_MODULO.includes(ind.codigo) ? `/areas/${area.slug}?desde=${m.fecha}&hasta=${m.fecha}` : `/registrar?fecha=${m.fecha}`;
    return {
      clave: `observado:${m.id}:${m.revisado_en}`,
      tipo: "Validación",
      severidad: "alta" as const,
      titulo: `Observado: ${ind.nombre} del ${m.fecha.split("-").reverse().join("/")}`,
      detalle: m.motivo ?? "",
      empresa: empresa.nombre,
      area: area.nombre,
      href: `/ir?empresa=${empresa.slug}&to=${encodeURIComponent(destino)}`,
    };
  });
  const n = porValidar?.count ?? 0;
  if (n)
    items.push({
      clave: `por-validar:${hoyLima()}`,
      tipo: "Validación",
      severidad: "media",
      titulo: n === 1 ? "1 registro por validar" : `${n} registros por validar`,
      detalle: "",
      empresa: u.rol === "gerencia" ? "Administración" : "Registros de las áreas",
      area: area?.nombre ?? "",
      href: "/validacion",
    });
  return items;
}

/** Al área, lo que Gerencia le comentó en un indicador; a Gerencia, lo que el área le respondió. */
async function avisosComentarios(u: UsuarioSesion): Promise<Omit<AvisoItem, "nuevo">[]> {
  const gerencia = u.rol === "gerencia";
  if (!gerencia && !u.area_id) return [];
  const cat = await obtenerCatalogo();
  let q = db()
    .from("comentarios_indicador")
    .select("id, empresa_id, area_id, indicador_id, de_gerencia, tipo, texto")
    .in("empresa_id", cat.empresas.map((e) => e.id))
    .order("creado_en", { ascending: false })
    .limit(500);
  if (!gerencia) q = q.eq("area_id", u.area_id!);
  const { data } = await q;
  return porResponder(data ?? [], gerencia).flatMap((c) => {
    const ind = cat.indicadores.find((i) => i.id === c.indicador_id);
    const empresa = cat.empresas.find((e) => e.id === c.empresa_id);
    const area = cat.areas.find((a) => a.id === c.area_id);
    if (!ind || !empresa || !area) return [];
    return {
      clave: `comentario:${c.id}`,
      tipo: gerencia ? "Respuesta" : "Comentario de Gerencia",
      severidad: c.tipo === "conforme" ? ("media" as const) : ("alta" as const),
      titulo: gerencia ? `${area.nombre} respondió: ${ind.nombre}` : c.tipo === "conforme" ? `Gerencia dio su conformidad: ${ind.nombre}` : `Gerencia comentó: ${ind.nombre}`,
      detalle: c.texto.length > 140 ? `${c.texto.slice(0, 140)}…` : c.texto,
      empresa: empresa.nombre,
      area: area.nombre,
      href: `/ir?empresa=${empresa.slug}&to=${encodeURIComponent(`/areas/${area.slug}?indicador=${ind.id}`)}`,
    };
  });
}

/**
 * Avisos del mes cerrado para la campana. Se pide desde el navegador DESPUÉS de mostrar la página
 * (nunca en el layout), y usa los datos en caché: no frena la navegación.
 */
export async function obtenerAvisos(): Promise<Avisos> {
  const u = await requerirUsuario();
  const catalogo = obtenerCatalogo();
  const [cat, ds, dsPropio, vistos, modulo, validacion, comentarios] = await Promise.all([
    catalogo,
    obtenerDataset(),
    u.rol !== "gerencia" && u.area_id ? obtenerDataset(true, u.area_id) : Promise.resolve(null),
    vistosDe(u.id),
    // Recordatorios del módulo de Inocuidad (actividades, inspección, vencimientos, uniformes)
    catalogo.then((c) => recordatoriosInocuidad(u, c, hoyLima())).catch(() => []),
    avisosValidacion(u).catch(() => []),
    avisosComentarios(u).catch(() => []),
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
  for (const r of [...comentarios, ...validacion].reverse()) if (!vistos.get(r.clave)) items.unshift({ ...r, nuevo: !vistos.has(r.clave) });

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
