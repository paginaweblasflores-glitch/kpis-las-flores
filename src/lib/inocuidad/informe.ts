import "server-only";
import { db } from "@/lib/supabase";
import { obtenerCatalogo, responsableDeArea } from "@/lib/data";
import { paraEmpresa, vencimientosA } from "@/lib/diario";
import { EVIDENCIAS_BUCKET } from "@/lib/evidencia";
import { sumarDias } from "@/lib/gc";
import type { Empresa, ItemLinea } from "@/lib/types";
import { aporteDeHoja } from "./aporte";
import { ZONAS, consolidar } from "./core";
import { fechasDe, idInformeSemanal, type Actividad } from "./cronograma";
import { pdfInforme, type DatosInforme } from "./informe-pdf";
import { informeCerrado } from "./semana-informe";
import { SLUG, inspeccionPorId, puntosChecklist } from "./servidor";

/** Hoja de inspección de la que sale el informe: su periodo (desde – hasta) manda. */
export type HojaInforme = { id: string; empresa_id: number; semana_inicio: string; desde: string | null; fecha_inspeccion: string; completa: boolean };
export const CAMPOS_HOJA = "id, empresa_id, semana_inicio, desde, fecha_inspeccion, completa";

/** Datos clave de la semana de una inspección (el detalle va en la hoja y en sus documentos). */
async function datosInforme(empresa: Empresa, fila: HojaInforme, hoy: string): Promise<DatosInforme> {
  const desde = fila.desde ?? fila.semana_inicio;
  const hasta = fila.fecha_inspeccion;
  const s = db();
  const cat = await obtenerCatalogo();
  const area = cat.areas.find((a) => a.slug === SLUG)!;
  const ind = (codigo: string) => {
    const i = cat.indicadores.find((x) => x.area_id === area.id && x.codigo === codigo);
    return i && paraEmpresa(i, empresa.id);
  };
  const iv = ind("vencimientos");
  const ic = ind("capacitaciones_inocuidad");
  const [hoja, puntos, responsable, anteriores, movs, entregas, acts, regs] = await Promise.all([
    inspeccionPorId(fila.id),
    puntosChecklist(),
    responsableDeArea(area.id, empresa.id),
    s.from("inocuidad_hallazgo").select("id, inspeccion:inocuidad_inspeccion!inner(fecha_inspeccion)").eq("empresa_id", empresa.id).neq("estado", "solucionado").neq("inspeccion_id", fila.id).lt("inspeccion.fecha_inspeccion", hasta),
    s.from("movimientos").select("indicador_id, fecha, tipo, valores, lineas").eq("empresa_id", empresa.id).in("indicador_id", [iv?.id ?? 0, ic?.id ?? 0]).order("fecha"),
    s.from("inocuidad_uniforme_entrega").select("id").eq("empresa_id", empresa.id).gte("fecha", desde).lte("fecha", hasta),
    s.from("inocuidad_actividad").select("id, nombre, descripcion, categoria, frecuencia, dias_semana, dia_mes, fecha_inicio, fecha_fin, hora, dias_aviso").eq("empresa_id", empresa.id).eq("activo", true),
    s.from("inocuidad_actividad_registro").select("actividad_id, fecha").eq("estado", "cumplida").gte("fecha", desde).lte("fecha", hasta),
  ]);
  // Un informe con datos a medias sería peor que ninguno
  for (const r of [anteriores, movs, entregas, acts, regs]) if (r.error) throw new Error("No se pudo armar el informe: " + r.error.message);
  if (!hoja) throw new Error("No se encontró la hoja de inspección.");

  const c = consolidar(puntos, hoja.respuestas, hoja.hallazgos);
  const v = aporteDeHoja(hoja, puntos, true).registros?.valores;
  const enSemana = (movs.data ?? []).filter((m) => m.tipo === "registro" && m.fecha >= desde && m.fecha <= hasta);
  const titulos = (id?: number) => enSemana.filter((m) => m.indicador_id === id).flatMap((m) => ((m.lineas ?? []) as ItemLinea[]).map((l) => l.titulo));
  // Los vencimientos se miran al generar el informe: lo vencido o por vencer que Administración debe atender
  const vencimientos = iv?.captura?.items ? vencimientosA(iv.captura.items, (movs.data ?? []).filter((m) => m.indicador_id === iv.id), hoy) : [];
  const actividades = ((acts.data ?? []) as Actividad[]).filter((a) => a.id !== idInformeSemanal(empresa.id));
  const hechas = new Set((regs.data ?? []).map((r) => `${r.actividad_id}|${r.fecha}`));
  const orden = (h: (typeof hoja.hallazgos)[number]) => {
    const z = ZONAS.findIndex((x) => h.zonas.includes(x.clave));
    return (z < 0 ? ZONAS.length : z) * 1000 + (h.punto_numero ?? 999);
  };

  return {
    empresa: { nombre: empresa.nombre, slug: empresa.slug },
    desde,
    hasta,
    avance: c.marcadas < c.celdas ? `${c.marcadas} de ${c.celdas}` : null,
    responsable: responsable ?? "",
    zonas: [...ZONAS.map((z) => ({ nombre: z.nombre, ...c.porZona[z.clave] })), { nombre: "Total", ...c.total }],
    registros: { revisados: v?.revisados ?? 0, conformes: v?.conformes ?? 0 },
    hallazgos: {
      total: hoja.hallazgos.length,
      solucionados: hoja.hallazgos.filter((h) => h.estado === "solucionado").length,
      anteriores: anteriores.data?.length ?? 0,
      porResolver: hoja.hallazgos
        .filter((h) => h.estado !== "solucionado")
        .sort((a, b) => orden(a) - orden(b))
        .map((h) => ({ lugar: h.zona_texto || "Hallazgo", hallazgo: h.hallazgo, responsable: h.responsable, plazo: h.plazo, enAtencion: h.estado === "en_atencion" })),
    },
    capacitaciones: titulos(ic?.id),
    renovaciones: titulos(iv?.id),
    porVencer: vencimientos.filter((x) => x.vence && (x.estado === "vencido" || x.estado === "por_vencer")).map((x) => ({ nombre: x.nombre, vence: x.vence!, vencido: x.estado === "vencido" })),
    uniformes: entregas.data?.length ?? 0,
    actividades: actividades.flatMap((a) =>
      fechasDe(a, desde, hasta)
        .filter((f) => hechas.has(`${a.id}|${f}`))
        .map(() => a.nombre),
    ),
    observaciones: hoja.observaciones.trim(),
  };
}

const carpeta = (empresaId: number) => `informes/inocuidad/${empresaId}`;
/** Lleva el periodo: si se corrigen las fechas de la hoja, se genera de nuevo. */
const archivo = (h: HojaInforme) => `${h.id}_${h.desde ?? h.semana_inicio}_${h.fecha_inspeccion}.pdf`;

/**
 * PDF de la semana de una inspección. Hasta su sábado de entrega se arma con lo último de la hoja;
 * terminado ese sábado queda guardado tal como fue (historial).
 */
export async function pdfInspeccion(empresa: Empresa, h: HojaInforme, hoy: string): Promise<Uint8Array> {
  const bucket = db().storage.from(EVIDENCIAS_BUCKET);
  const ruta = `${carpeta(empresa.id)}/${archivo(h)}`;
  const fijo = informeCerrado(h, hoy);
  if (fijo) {
    const { data } = await bucket.download(ruta);
    if (data) return new Uint8Array(await data.arrayBuffer());
  }
  const pdf = pdfInforme(await datosInforme(empresa, h, hoy));
  // Si otro lo guardó a la vez, se conserva el primero
  if (fijo) await bucket.upload(ruta, pdf, { contentType: "application/pdf", upsert: false });
  return pdf;
}

/** Guarda los informes que falten de las inspecciones cuyo sábado ya terminó (tarea automática). */
export async function generarPendientes(hoy: string) {
  const cat = await obtenerCatalogo();
  const { data, error } = await db().from("inocuidad_inspeccion").select(CAMPOS_HOJA).eq("completa", true).gte("fecha_inspeccion", sumarDias(hoy, -60));
  if (error) throw new Error(error.message);
  const listas = ((data ?? []) as HojaInforme[]).filter((h) => informeCerrado(h, hoy));
  let creados = 0;
  for (const e of cat.empresas) {
    const suyas = listas.filter((h) => h.empresa_id === e.id);
    if (!suyas.length) continue;
    const { data: hay, error: mal } = await db().storage.from(EVIDENCIAS_BUCKET).list(carpeta(e.id), { limit: 1000 });
    if (mal) throw new Error(mal.message);
    const nombres = new Set((hay ?? []).map((f) => f.name));
    for (const h of suyas)
      if (!nombres.has(archivo(h))) {
        await pdfInspeccion(e, h, hoy);
        creados++;
      }
  }
  return creados;
}
