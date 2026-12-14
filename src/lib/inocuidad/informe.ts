import "server-only";
import { db } from "@/lib/supabase";
import { obtenerCatalogo, responsableDeArea } from "@/lib/data";
import { vencimientosA } from "@/lib/diario";
import { EVIDENCIAS_BUCKET } from "@/lib/evidencia";
import { sumarDias } from "@/lib/gc";
import type { Empresa, ItemLinea } from "@/lib/types";
import { aporteDeHoja } from "./aporte";
import { ESTADOS_HALLAZGO, ZONAS, consolidar, periodoTexto, CONTROLES_MOF, zonaTextoAlDia, type Zona } from "./core";
import { CATEGORIAS, fechasDe, idInformeSemanal, type Actividad } from "./cronograma";
import { pdfInforme, type DatosInforme, type HallazgoInforme } from "./informe-pdf";
import { cerrada, domingoInicial, sabadosCerrados } from "./semana-informe";
import { SLUG, inspeccionPorId, puntosChecklist } from "./servidor";

const estadoTexto = (v: string) => ESTADOS_HALLAZGO.find((e) => e.valor === v)?.texto ?? v;

/** Todo lo que Inocuidad hizo en un negocio en la semana que termina ese sábado. */
async function datosInforme(empresa: Empresa, sabado: string, hoy: string): Promise<DatosInforme> {
  const desde = domingoInicial(sabado);
  const corte = sabado < hoy ? sabado : hoy;
  const s = db();
  const cat = await obtenerCatalogo();
  const area = cat.areas.find((a) => a.slug === SLUG)!;
  const ind = (codigo: string) => cat.indicadores.find((i) => i.area_id === area.id && i.codigo === codigo);
  const iv = ind("vencimientos");
  const ic = ind("capacitaciones_inocuidad");
  const [hojas, hallazgos, movs, entregas, acts, regs, puntos, responsable] = await Promise.all([
    s.from("inocuidad_inspeccion").select("id").eq("empresa_id", empresa.id).gte("fecha_inspeccion", desde).lte("fecha_inspeccion", sabado).order("fecha_inspeccion"),
    s.from("inocuidad_hallazgo").select("punto_numero, zonas, zona_texto, hallazgo, accion, responsable, plazo, estado, cerrado_en, inspeccion:inocuidad_inspeccion!inner(fecha_inspeccion)").eq("empresa_id", empresa.id).order("creado_en").order("orden").limit(1000),
    s.from("movimientos").select("indicador_id, fecha, tipo, valores, lineas").eq("empresa_id", empresa.id).in("indicador_id", [iv?.id ?? 0, ic?.id ?? 0]).order("fecha"),
    s.from("inocuidad_uniforme_entrega").select("fecha, vence, mozo:inocuidad_mozo!inner(nombre)").eq("empresa_id", empresa.id).gte("fecha", desde).lte("fecha", sabado).order("fecha"),
    s.from("inocuidad_actividad").select("id, nombre, descripcion, categoria, frecuencia, dias_semana, dia_mes, fecha_inicio, fecha_fin, hora, dias_aviso").eq("empresa_id", empresa.id).eq("activo", true),
    s.from("inocuidad_actividad_registro").select("actividad_id, fecha, estado").gte("fecha", desde).lte("fecha", sabado),
    puntosChecklist(),
    responsableDeArea(area.id),
  ]);
  // Un informe con datos a medias sería peor que ninguno
  for (const r of [hojas, hallazgos, movs, entregas, acts, regs]) if (r.error) throw new Error("No se pudo armar el informe: " + r.error.message);

  const inspecciones = (await Promise.all((hojas.data ?? []).map((h) => inspeccionPorId(h.id)))).filter((x) => x !== null);
  const filaH = (h: NonNullable<typeof hallazgos.data>[number]): HallazgoInforme => ({
    lugar: zonaTextoAlDia(h.zona_texto ?? "", h.zonas as Zona[], h.punto_numero) || "Hallazgo",
    hallazgo: h.hallazgo,
    accion: h.accion ?? "",
    responsable: h.responsable ?? "",
    plazo: h.plazo ?? "",
    estado: estadoTexto(h.estado),
    clave: h.estado,
  });
  // Cocina, Azafate, Karaoke; dentro de cada área, por ítem; al final los que no vienen del checklist
  const orden = (h: { zonas: unknown; punto_numero: number | null }) => {
    const z = ZONAS.findIndex((x) => (h.zonas as Zona[]).includes(x.clave));
    return (z < 0 ? ZONAS.length : z) * 1000 + (h.punto_numero ?? 999);
  };
  const fechaDe = (h: { inspeccion: unknown }) => (h.inspeccion as { fecha_inspeccion: string }).fecha_inspeccion;
  const todos = [...(hallazgos.data ?? [])].sort((a, b) => fechaDe(a).localeCompare(fechaDe(b)) || orden(a) - orden(b));
  const deLaSemana = todos.filter((h) => fechaDe(h) >= desde && fechaDe(h) <= sabado);
  // De semanas anteriores: lo que sigue abierto y lo que se cerró en esta semana
  const anteriores = todos.filter((h) => fechaDe(h) < desde && (h.estado !== "solucionado" || (h.cerrado_en && h.cerrado_en >= desde && h.cerrado_en <= sabado)));

  const registros = { revisados: 0, conformes: 0, revisados_bpm: 0, conformes_bpm: 0, revisados_phs: 0, conformes_phs: 0 };
  for (const h of inspecciones) {
    const v = aporteDeHoja(h, puntos, true).registros?.valores;
    if (v) for (const k of Object.keys(registros) as (keyof typeof registros)[]) registros[k] += v[k] ?? 0;
  }

  const enSemana = (movs.data ?? []).filter((m) => m.tipo === "registro" && m.fecha >= desde && m.fecha <= sabado);
  const lineasDe = (id?: number) => enSemana.filter((m) => m.indicador_id === id).flatMap((m) => ((m.lineas ?? []) as ItemLinea[]).map((l) => ({ ...l, fecha: m.fecha as string })));
  const vencimientos = iv?.captura?.items ? vencimientosA(iv.captura.items, (movs.data ?? []).filter((m) => m.indicador_id === iv.id), corte) : [];

  const estadoDe = new Map((regs.data ?? []).map((r) => [`${r.actividad_id}|${r.fecha}`, r.estado as string]));
  const actividades = ((acts.data ?? []) as Actividad[]).filter((a) => a.id !== idInformeSemanal(empresa.id)); // entregar este informe no es parte de lo informado
  const agenda = (d: string, h: string) =>
    actividades
      .flatMap((a) => fechasDe(a, d, h).map((f) => ({ fecha: f, nombre: a.nombre, tipo: CATEGORIAS[a.categoria], estado: estadoDe.get(`${a.id}|${f}`) ?? (f > corte ? "por_hacer" : "pendiente") })))
      .sort((a, b) => a.fecha.localeCompare(b.fecha));

  return {
    empresa: { nombre: empresa.nombre, slug: empresa.slug },
    desde,
    hasta: sabado,
    enCurso: !cerrada(sabado, hoy),
    responsable: responsable ?? "",
    inspecciones: inspecciones.map((h) => {
      const c = consolidar(puntos, h.respuestas, h.hallazgos);
      return {
        periodo: periodoTexto(h.desde, h.fecha_inspeccion),
        inspector: h.inspector,
        completa: c.marcadas >= c.celdas,
        avance: `${c.marcadas} de ${c.celdas}`,
        zonas: [...ZONAS.map((z) => ({ nombre: z.nombre, ...c.porZona[z.clave], entrevistado: h.responsables[z.clave] ?? "" })), { nombre: "Total", ...c.total, entrevistado: "" }],
        control: CONTROLES_MOF.map((x) => ({ nombre: x.texto, estado: h.control_mof[x.clave] ?? "" })).filter((x) => x.estado),
        observaciones: h.observaciones.trim(),
      };
    }),
    registros,
    hallazgos: deLaSemana.map(filaH),
    anteriores: anteriores.map(filaH),
    solucionados: todos.filter((h) => h.estado === "solucionado" && h.cerrado_en && h.cerrado_en >= desde && h.cerrado_en <= sabado).length,
    pendientes: todos.filter((h) => h.estado !== "solucionado" && fechaDe(h) <= sabado).length,
    capacitaciones: lineasDe(ic?.id).map((l) => ({ fecha: l.fecha, nombre: l.titulo, participantes: l.numero ?? null, conforme: l.ok ?? null })),
    renovaciones: lineasDe(iv?.id).map((l) => ({ fecha: l.fecha, nombre: l.titulo })),
    porVencer: vencimientos.filter((v) => v.vence && (v.estado === "vencido" || v.estado === "por_vencer")).map((v) => ({ nombre: v.nombre, vence: v.vence!, vencido: v.estado === "vencido" })),
    uniformes: (entregas.data ?? []).map((e) => ({ fecha: e.fecha as string, vence: e.vence as string, nombre: (e.mozo as unknown as { nombre: string }).nombre })),
    actividades: agenda(desde, sabado),
    proximas: agenda(sumarDias(sabado, 1), sumarDias(sabado, 7)),
  };
}

const rutaPdf = (empresaId: number, sabado: string) => `informes/inocuidad/${empresaId}/${sabado}.pdf`;

/**
 * PDF de la semana. La semana en curso se arma al momento; una cerrada se genera una sola vez y queda
 * guardada tal como fue (historial), aunque después cambien los datos.
 */
export async function pdfSemana(empresa: Empresa, sabado: string, hoy: string): Promise<Uint8Array> {
  const bucket = db().storage.from(EVIDENCIAS_BUCKET);
  const ruta = rutaPdf(empresa.id, sabado);
  const fija = cerrada(sabado, hoy);
  if (fija) {
    const { data } = await bucket.download(ruta);
    if (data) return new Uint8Array(await data.arrayBuffer());
  }
  const pdf = pdfInforme(await datosInforme(empresa, sabado, hoy));
  // Si otro lo guardó a la vez, se conserva el primero
  if (fija) await bucket.upload(ruta, pdf, { contentType: "application/pdf", upsert: false });
  return pdf;
}

/** Genera y guarda los informes que falten de las últimas semanas cerradas (tarea automática del sábado). */
export async function generarPendientes(hoy: string) {
  const cat = await obtenerCatalogo();
  const sabados = sabadosCerrados(hoy).slice(0, 4);
  let creados = 0;
  if (!sabados.length) return creados;
  for (const e of cat.empresas) {
    const { data, error } = await db().storage.from(EVIDENCIAS_BUCKET).list(`informes/inocuidad/${e.id}`, { limit: 100, sortBy: { column: "name", order: "desc" } });
    if (error) throw new Error(error.message);
    const hay = new Set((data ?? []).map((f) => f.name));
    for (const s of sabados)
      if (!hay.has(`${s}.pdf`)) {
        await pdfSemana(e, s, hoy);
        creados++;
      }
  }
  return creados;
}
