import { jsPDF } from "jspdf";
import autoTable, { type CellHookData, type RowInput } from "jspdf-autotable";
import { fecha, hoyISO, sumarDias } from "@/lib/gc";
import { cumplimiento, periodoTexto, type Conteo } from "./core";
import LOGOS from "./logos-informe.json";

export type HallazgoInforme = { lugar: string; hallazgo: string; accion: string; responsable: string; plazo: string; estado: string; clave: string };
type Agenda = { fecha: string; nombre: string; tipo: string; estado: string };

export type DatosInforme = {
  empresa: { nombre: string; slug: string };
  desde: string;
  hasta: string;
  enCurso: boolean;
  responsable: string;
  inspecciones: {
    periodo: string;
    inspector: string;
    completa: boolean;
    avance: string;
    zonas: ({ nombre: string; entrevistado: string } & Conteo)[];
    control: { nombre: string; estado: string }[];
    observaciones: string;
  }[];
  registros: { revisados: number; conformes: number; revisados_bpm: number; conformes_bpm: number; revisados_phs: number; conformes_phs: number };
  hallazgos: HallazgoInforme[];
  anteriores: HallazgoInforme[];
  solucionados: number;
  pendientes: number;
  capacitaciones: { fecha: string; nombre: string; participantes: number | null; conforme: boolean | null }[];
  renovaciones: { fecha: string; nombre: string }[];
  porVencer: { nombre: string; vence: string; vencido: boolean }[];
  uniformes: { fecha: string; vence: string; nombre: string }[];
  actividades: Agenda[];
  proximas: Agenda[];
};

type RGB = [number, number, number];
const TINTA: RGB = [38, 34, 31];
const GRIS: RGB = [108, 99, 92];
const LINEA: RGB = [222, 217, 211];
const SUAVE: RGB = [246, 244, 241];
const MARCA: RGB = [44, 89, 103];
const BIEN: RGB = [38, 115, 55];
const MAL: RGB = [179, 38, 30];
const AVISO: RGB = [154, 100, 0];
const COLOR: Record<string, RGB> = { solucionado: BIEN, en_atencion: AVISO, pendiente: MAL, cumplida: BIEN, no_cumplida: MAL };
const ESTADO_ACT: Record<string, string> = { cumplida: "Cumplida", no_cumplida: "No cumplida", anulada: "Anulada", pendiente: "Pendiente", por_hacer: "Por realizar" };

const M = 16; // margen en mm
const ANCHO = 210 - M * 2;
const PIE = 18;

/** La fuente del PDF no tiene emojis ni símbolos raros: se cambian o se quitan para que no salgan letras extrañas. */
const limpio = (t: string) =>
  t
    .replace(/[–—−]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/[•●]/g, "·")
    .replace(/ /g, " ")
    .replace(/[^\n\x20-\x7e¡-ÿ]/g, "")
    .trim();
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const porcentaje = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)} %` : "-");

/** Informe semanal de Inocuidad para Administración: A4 vertical, con el logo en texto del negocio. */
export function pdfInforme(d: DatosInforme): Uint8Array {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title: `Informe semanal de Inocuidad - ${d.empresa.nombre} - ${periodoTexto(d.desde, d.hasta)}`, author: "Inocuidad", creator: "Gestión Corporativa Las Flores" });
  let y = 14;
  const color = (c: RGB) => doc.setTextColor(...c);
  const letra = (tam: number, negrita = false, c: RGB = TINTA) => {
    doc.setFont("helvetica", negrita ? "bold" : "normal");
    doc.setFontSize(tam);
    color(c);
  };
  /** Pasa a otra página si lo que sigue no entra. */
  const espacio = (alto: number) => {
    if (y + alto > 297 - PIE) {
      doc.addPage();
      y = 18;
    }
  };

  // ---------------------------------------------------------------- Encabezado
  const logo = (LOGOS as Record<string, { datos: string; ancho: number; alto: number }>)[d.empresa.slug] ?? LOGOS["las-flores"];
  const escala = Math.min(50 / logo.ancho, 19 / logo.alto);
  doc.addImage(logo.datos, "PNG", M, y, logo.ancho * escala, logo.alto * escala);
  letra(15, true);
  doc.text("Informe semanal de Inocuidad", 210 - M, y + 6, { align: "right" });
  letra(10, false, GRIS);
  doc.text(limpio(`Semana del ${periodoTexto(d.desde, d.hasta)}`), 210 - M, y + 12, { align: "right" });
  doc.text(limpio(d.empresa.nombre), 210 - M, y + 17, { align: "right" });
  y += 23;
  doc.setDrawColor(...MARCA);
  doc.setLineWidth(0.7);
  doc.line(M, y, 210 - M, y);
  y += 6;
  letra(9.5);
  doc.text("Para:", M, y);
  doc.text("De:", M + ANCHO / 2, y);
  letra(9.5, true);
  doc.text("Administración", M + 11, y);
  doc.text(limpio(d.responsable ? `${d.responsable} · Inocuidad` : "Inocuidad"), M + ANCHO / 2 + 8, y);
  y += 5;
  if (d.enCurso) {
    letra(8.5, false, AVISO);
    doc.text(`Semana en curso: avance hasta el ${fecha(hoyISO())}.`, M, y + 1);
    y += 5;
  }
  y += 3;

  // ---------------------------------------------------------------- Resumen
  const total = d.inspecciones.reduce((t, i) => { const z = i.zonas.at(-1)!; return { C: t.C + z.C, NC: t.NC + z.NC }; }, { C: 0, NC: 0 });
  const tarjetas: [string, string, string][] = [
    ["Cumplimiento", total.C + total.NC ? cumplimiento(total) : "-", d.inspecciones.length ? plural(d.inspecciones.length, "inspección", "inspecciones") : "Sin inspección"],
    ["Registros conformes", d.registros.revisados ? `${d.registros.conformes}/${d.registros.revisados}` : "-", porcentaje(d.registros.conformes, d.registros.revisados)],
    ["Hallazgos", String(d.hallazgos.length), `${d.solucionados} solucionados en la semana`],
    ["Sin solucionar", String(d.pendientes), "Incluye semanas anteriores"],
  ];
  const an = (ANCHO - 9) / 4;
  tarjetas.forEach(([t, v, n], i) => {
    const x = M + i * (an + 3);
    doc.setFillColor(...SUAVE);
    doc.roundedRect(x, y, an, 21, 1.4, 1.4, "F");
    letra(8, false, GRIS);
    doc.text(t, x + 3.5, y + 5.5);
    letra(15, true, i === 3 && d.pendientes ? MAL : TINTA);
    doc.text(v, x + 3.5, y + 13);
    letra(7.2, false, GRIS);
    doc.text(n, x + 3.5, y + 18);
  });
  y += 28;

  // ---------------------------------------------------------------- Bloques
  let n = 0;
  const titulo = (t: string, alto = 24) => {
    espacio(alto);
    n++;
    letra(11.5, true, MARCA);
    doc.text(`${n}. ${t}`, M, y);
    y += 3;
  };
  const tabla = (head: string[], body: RowInput[], anchos: Record<number, number>, opc: { centro?: number[]; alPintar?: (c: CellHookData) => void } = {}) => {
    autoTable(doc, {
      startY: y,
      head: [head],
      body,
      theme: "plain",
      margin: { left: M, right: M, top: 18, bottom: PIE },
      styles: { font: "helvetica", fontSize: 8.3, cellPadding: { top: 1.7, bottom: 1.7, left: 2, right: 2 }, textColor: TINTA, lineColor: LINEA, lineWidth: { bottom: 0.2 }, valign: "top", overflow: "linebreak" },
      headStyles: { fillColor: MARCA, textColor: 255, fontStyle: "bold", fontSize: 8 },
      columnStyles: Object.fromEntries(head.map((_, i) => [i, { ...(anchos[i] ? { cellWidth: anchos[i] } : {}), halign: opc.centro?.includes(i) ? "center" : "left" }])),
      rowPageBreak: "avoid",
      didParseCell: (c) => {
        if (c.section === "head" && opc.centro?.includes(c.column.index)) c.cell.styles.halign = "center";
        opc.alPintar?.(c);
      },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  };
  const parrafo = (t: string, c: RGB = TINTA) => {
    letra(9, false, c);
    for (const l of doc.splitTextToSize(limpio(t), ANCHO) as string[]) {
      espacio(5);
      letra(9, false, c);
      doc.text(l, M, y + 2);
      y += 4.4;
    }
  };
  const nada = (t: string) => {
    parrafo(t, GRIS);
    y += 5;
  };

  titulo("Inspección semanal");
  if (!d.inspecciones.length) nada("No se registró una inspección que termine en esta semana.");
  for (const i of d.inspecciones) {
    parrafo(`Inspección del ${i.periodo}${i.inspector ? ` · Inspector: ${i.inspector}` : ""}${i.completa ? "" : ` · Sin completar (${i.avance} casillas)`}`);
    y += 1;
    tabla(
      ["Área", "Conforme", "No conforme", "No aplica", "No verificado", "Cumplimiento", "Responsable entrevistado"],
      i.zonas.map((z) => [z.nombre, z.C, z.NC, z.NA, z.NV, cumplimiento(z), limpio(z.entrevistado)]),
      { 0: 30, 1: 19, 2: 23, 3: 18, 4: 24, 5: 25 },
      {
        centro: [1, 2, 3, 4, 5],
        alPintar: (c) => {
          if (c.section !== "body") return;
          if (c.row.index === i.zonas.length - 1) c.cell.styles.fontStyle = "bold";
          if (c.column.index === 2 && Number(c.cell.raw) > 0) Object.assign(c.cell.styles, { textColor: MAL, fontStyle: "bold" });
        },
      },
    );
    if (i.control.length) {
      y -= 3;
      parrafo(`Control general: ${i.control.map((x) => `${x.nombre} (${x.estado.toLowerCase()})`).join(", ")}.`);
      y += 5;
    }
  }

  const tablaHallazgos = (l: HallazgoInforme[]) =>
    tabla(
      ["Área / ítem", "Hallazgo", "Acción correctiva", "Responsable", "Plazo", "Estado"],
      l.map((h) => [limpio(h.lugar), limpio(h.hallazgo), limpio(h.accion) || "Sin definir", limpio(h.responsable) || "-", limpio(h.plazo) || "-", h.estado]),
      { 0: 28, 3: 25, 4: 18, 5: 24 },
      {
        alPintar: (c) => {
          if (c.section !== "body") return;
          const h = l[c.row.index];
          if (c.column.index === 5) Object.assign(c.cell.styles, { textColor: COLOR[h.clave] ?? TINTA, fontStyle: "bold" });
          if (c.column.index === 2 && !h.accion) c.cell.styles.textColor = MAL;
        },
      },
    );
  titulo("Hallazgos de la semana", 30);
  if (d.hallazgos.length) tablaHallazgos(d.hallazgos);
  else nada("No se encontraron hallazgos en la semana.");
  if (d.anteriores.length) {
    titulo("Hallazgos de semanas anteriores", 30);
    tablaHallazgos(d.anteriores);
  }

  titulo("Capacitaciones");
  if (d.capacitaciones.length)
    tabla(["Fecha", "Capacitación", "Participantes", "Resultado"], d.capacitaciones.map((x) => [fecha(x.fecha), limpio(x.nombre), x.participantes ?? "-", x.conforme == null ? "-" : x.conforme ? "Conforme" : "No conforme"]), { 0: 24, 2: 27, 3: 28 }, { centro: [2] });
  else nada("No se realizaron capacitaciones en la semana.");

  titulo("Vencimientos y renovaciones");
  const vencen: RowInput[] = [...d.renovaciones.map((x) => [limpio(x.nombre), fecha(x.fecha), "Renovado"]), ...d.porVencer.map((x) => [limpio(x.nombre), fecha(x.vence), x.vencido ? "Vencido" : "Por vencer"])];
  if (vencen.length)
    tabla(["Control", "Fecha", "Estado"], vencen, { 1: 32, 2: 32 }, {
      alPintar: (c) => {
        if (c.section === "body" && c.column.index === 2) Object.assign(c.cell.styles, { fontStyle: "bold", textColor: c.cell.raw === "Renovado" ? BIEN : c.cell.raw === "Vencido" ? MAL : AVISO });
      },
    });
  else nada("Sin renovaciones en la semana y sin controles vencidos ni por vencer en 30 días.");

  titulo("Uniformes entregados");
  if (d.uniformes.length) tabla(["Personal", "Entrega", "Próxima renovación"], d.uniformes.map((x) => [limpio(x.nombre), fecha(x.fecha), fecha(x.vence)]), { 1: 32, 2: 40 });
  else nada("No se entregaron uniformes en la semana.");

  if (d.actividades.length) {
    titulo("Actividades del cronograma");
    tabla(["Fecha", "Actividad", "Tipo", "Estado"], d.actividades.map((x) => [fecha(x.fecha), limpio(x.nombre), x.tipo, ESTADO_ACT[x.estado] ?? x.estado]), { 0: 24, 2: 27, 3: 26 }, {
      alPintar: (c) => {
        if (c.section === "body" && c.column.index === 3) Object.assign(c.cell.styles, { fontStyle: "bold", textColor: COLOR[d.actividades[c.row.index].estado] ?? GRIS });
      },
    });
  }
  const obs = d.inspecciones.map((i) => i.observaciones).filter(Boolean);
  if (obs.length) {
    titulo("Observaciones y requerimientos a Administración", 18);
    obs.forEach((o) => parrafo(o));
    y += 5;
  }
  if (d.proximas.length) {
    titulo(`Programado para la próxima semana (${periodoTexto(sumarDias(d.hasta, 1), sumarDias(d.hasta, 7))})`);
    tabla(["Fecha", "Actividad", "Tipo"], d.proximas.map((x) => [fecha(x.fecha), limpio(x.nombre), x.tipo]), { 0: 24, 2: 30 });
  }

  // ---------------------------------------------------------------- Firmas y pie
  espacio(34);
  y += 20;
  doc.setDrawColor(...TINTA);
  doc.setLineWidth(0.25);
  ([["Responsable de Inocuidad", limpio(d.responsable)], ["Administración", "Recibido"]] as const).forEach(([cargo, quien], i) => {
    const x = M + 8 + i * (ANCHO / 2);
    const w = ANCHO / 2 - 16;
    doc.line(x, y, x + w, y);
    letra(9, true);
    doc.text(cargo, x + w / 2, y + 4.5, { align: "center" });
    letra(8.5, false, GRIS);
    if (quien) doc.text(quien, x + w / 2, y + 9, { align: "center" });
  });
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setDrawColor(...LINEA);
    doc.setLineWidth(0.2);
    doc.line(M, 297 - 13, 210 - M, 297 - 13);
    letra(7.5, false, GRIS);
    doc.text(limpio(`${d.empresa.nombre} · Inocuidad · Generado el ${fecha(hoyISO())}`), M, 297 - 8.5);
    doc.text(`Página ${p} de ${paginas}`, 210 - M, 297 - 8.5, { align: "right" });
  }
  return new Uint8Array(doc.output("arraybuffer"));
}
