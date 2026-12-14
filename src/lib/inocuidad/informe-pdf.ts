import { jsPDF } from "jspdf";
import autoTable, { type CellHookData, type RowInput } from "jspdf-autotable";
import { fecha, hoyISO } from "@/lib/gc";
import { cumplimiento, periodoTexto, type Conteo } from "./core";
import LOGOS from "./logos-informe.json";

export type DatosInforme = {
  empresa: { nombre: string; slug: string };
  /** Periodo de la inspección */
  desde: string;
  hasta: string;
  /** «38 de 73» si la hoja aún no está completa */
  avance: string | null;
  responsable: string;
  zonas: ({ nombre: string } & Conteo)[];
  registros: { revisados: number; conformes: number };
  hallazgos: {
    total: number;
    solucionados: number;
    /** Sin solucionar de inspecciones anteriores */
    anteriores: number;
    porResolver: { lugar: string; hallazgo: string; responsable: string; plazo: string; enAtencion: boolean }[];
  };
  capacitaciones: string[];
  renovaciones: string[];
  porVencer: { nombre: string; vence: string; vencido: boolean }[];
  uniformes: number;
  actividades: string[];
  observaciones: string;
};

type RGB = [number, number, number];
const TINTA: RGB = [38, 34, 31];
const GRIS: RGB = [108, 99, 92];
const LINEA: RGB = [222, 217, 211];
const SUAVE: RGB = [246, 244, 241];
const MARCA: RGB = [44, 89, 103];
const MAL: RGB = [179, 38, 30];
const AVISO: RGB = [154, 100, 0];

const M = 16; // margen en mm
const ANCHO = 210 - M * 2;
/** Los hallazgos por resolver que se nombran; el resto va en la hoja de inspección. */
const MAX_HALLAZGOS = 8;

/** La fuente del PDF no tiene emojis ni símbolos raros: se cambian o se quitan para que no salgan letras extrañas. */
const limpio = (t: string) =>
  t
    .replace(/[–—−]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/[•●]/g, "·")
    .replace(/\s+/g, " ")
    .replace(/[^\x20-\x7e¡-ÿ]/g, "")
    .trim();
const corto = (t: string, max: number) => {
  const l = limpio(t);
  return l.length <= max ? l : l.slice(0, max).replace(/\s+\S*$/, "") + "...";
};

/** Resumen semanal de Inocuidad para Administración: una página A4 vertical con los datos clave. */
export function pdfInforme(d: DatosInforme): Uint8Array {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title: `Resumen semanal de Inocuidad - ${d.empresa.nombre} - ${periodoTexto(d.desde, d.hasta)}`, author: "Inocuidad", creator: "Gestión Corporativa Las Flores" });
  let y = 14;
  const letra = (tam: number, negrita = false, c: RGB = TINTA) => {
    doc.setFont("helvetica", negrita ? "bold" : "normal");
    doc.setFontSize(tam);
    doc.setTextColor(...c);
  };

  // Encabezado
  const logo = (LOGOS as Record<string, { datos: string; ancho: number; alto: number }>)[d.empresa.slug] ?? LOGOS["las-flores"];
  const escala = Math.min(50 / logo.ancho, 19 / logo.alto);
  doc.addImage(logo.datos, "PNG", M, y, logo.ancho * escala, logo.alto * escala);
  letra(15, true);
  doc.text("Resumen semanal de Inocuidad", 210 - M, y + 6, { align: "right" });
  letra(10.5, true, MARCA);
  doc.text(`Del ${periodoTexto(d.desde, d.hasta)}`, 210 - M, y + 12, { align: "right" });
  letra(10, false, GRIS);
  doc.text(limpio(d.empresa.nombre), 210 - M, y + 17, { align: "right" });
  y += 23;
  doc.setDrawColor(...MARCA);
  doc.setLineWidth(0.7);
  doc.line(M, y, 210 - M, y);
  y += 6.5;
  const dato = (etiqueta: string, valor: string, x: number) => {
    letra(9.5, false, GRIS);
    doc.text(etiqueta, x, y);
    const w = doc.getTextWidth(etiqueta) + 2;
    letra(9.5, true);
    doc.text(limpio(valor), x + w, y);
  };
  dato("Para:", "Administración", M);
  dato("De:", d.responsable ? `${d.responsable} · Inocuidad` : "Inocuidad", M + ANCHO / 2);
  if (d.avance) {
    y += 5.5;
    letra(8.8, false, AVISO);
    doc.text(`La hoja de inspección aún no está completa (${d.avance} casillas).`, M, y);
  }
  y += 6;

  // Datos clave
  const total = d.zonas.at(-1)!;
  const abiertos = d.hallazgos.total - d.hallazgos.solucionados;
  const pct = d.registros.revisados ? `${((d.registros.conformes / d.registros.revisados) * 100).toFixed(1)} %` : "Sin registros";
  const tarjetas: [string, string, string, RGB?][] = [
    ["Cumplimiento", total.C + total.NC ? cumplimiento(total) : "-", `${total.C} conformes, ${total.NC} no conformes`],
    ["Registros conformes", d.registros.revisados ? `${d.registros.conformes} de ${d.registros.revisados}` : "-", pct],
    ["Hallazgos", String(d.hallazgos.total), `${d.hallazgos.solucionados} ${d.hallazgos.solucionados === 1 ? "solucionado" : "solucionados"}`],
    ["Por resolver", String(abiertos), d.hallazgos.anteriores ? `más ${d.hallazgos.anteriores} de semanas anteriores` : "de esta inspección", abiertos ? MAL : undefined],
  ];
  const an = (ANCHO - 9) / 4;
  tarjetas.forEach(([t, v, n, c], i) => {
    const x = M + i * (an + 3);
    doc.setFillColor(...SUAVE);
    doc.roundedRect(x, y, an, 23, 1.4, 1.4, "F");
    letra(8.2, false, GRIS);
    doc.text(t, x + 3.5, y + 6);
    letra(15.5, true, c ?? TINTA);
    doc.text(v, x + 3.5, y + 14);
    letra(7.2, false, GRIS);
    doc.text(n, x + 3.5, y + 19.3);
  });
  y += 32;

  const titulo = (t: string) => {
    letra(11.5, true, MARCA);
    doc.text(t, M, y);
    y += 3;
  };
  const tabla = (head: string[], body: RowInput[], anchos: Record<number, number>, centro: number[], alPintar?: (c: CellHookData) => void) => {
    autoTable(doc, {
      startY: y,
      head: [head],
      body,
      theme: "plain",
      margin: { left: M, right: M, bottom: 16 },
      styles: { font: "helvetica", fontSize: 8.8, cellPadding: { top: 1.7, bottom: 1.7, left: 2, right: 2 }, textColor: TINTA, lineColor: LINEA, lineWidth: { bottom: 0.2 }, valign: "middle", overflow: "linebreak" },
      headStyles: { fillColor: MARCA, textColor: 255, fontStyle: "bold", fontSize: 8.2 },
      columnStyles: Object.fromEntries(head.map((_, i) => [i, { ...(anchos[i] ? { cellWidth: anchos[i] } : {}), halign: centro.includes(i) ? "center" : "left" }])),
      didParseCell: (c) => {
        if (c.section === "head" && centro.includes(c.column.index)) c.cell.styles.halign = "center";
        if (c.section === "body") alPintar?.(c);
      },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  };

  titulo("Resultado por área");
  tabla(
    ["Área", "Cumplimiento", "No conformes", "Hallazgos", "Solucionados"],
    d.zonas.map((z) => [z.nombre, cumplimiento(z), z.NC, z.exigibles, z.cerrados]),
    { 1: 34, 2: 32, 3: 30, 4: 32 },
    [1, 2, 3, 4],
    (c) => {
      if (c.row.index === d.zonas.length - 1) c.cell.styles.fontStyle = "bold";
    },
  );

  const p = d.hallazgos.porResolver;
  if (p.length) {
    titulo("Hallazgos por resolver");
    tabla(
      ["Área", "Hallazgo", "Responsable", "Plazo", "Estado"],
      p.slice(0, MAX_HALLAZGOS).map((h) => [corto(h.lugar, 30), corto(h.hallazgo, 90), corto(h.responsable, 30) || "Por definir", corto(h.plazo, 20) || "Por definir", h.enAtencion ? "En atención" : "Pendiente"]),
      { 0: 30, 2: 32, 3: 23, 4: 23 },
      [],
      (c) => {
        if (c.column.index === 4) Object.assign(c.cell.styles, { fontStyle: "bold", textColor: p[c.row.index].enAtencion ? AVISO : MAL });
        if (c.cell.raw === "Por definir") c.cell.styles.textColor = MAL;
      },
    );
    if (p.length > MAX_HALLAZGOS) {
      y -= 4.5;
      letra(8.3, false, GRIS);
      doc.text(`Y ${p.length - MAX_HALLAZGOS} más en la hoja de inspección.`, M, y);
      y += 8;
    }
  }

  // Lo demás de la semana, en una línea cada cosa
  const lista = (l: string[], nada: string) => (l.length ? `${l.length} · ${corto([...new Set(l)].join(", "), 105)}` : nada);
  const otros: [string, string][] = [
    ["Capacitaciones", lista(d.capacitaciones, "Ninguna en la semana")],
    ["Uniformes entregados", d.uniformes ? String(d.uniformes) : "Ninguno en la semana"],
    ...(d.renovaciones.length ? ([["Renovaciones", lista(d.renovaciones, "")]] as [string, string][]) : []),
    ...(d.actividades.length ? ([["Actividades cumplidas", lista(d.actividades, "")]] as [string, string][]) : []),
    ["Vencimientos por atender", d.porVencer.length ? corto(d.porVencer.map((v) => `${v.nombre} (${v.vencido ? "venció" : "vence"} el ${fecha(v.vence)})`).join("; "), 190) : "Ninguno en los próximos 30 días"],
    ...(d.observaciones ? ([["Para Administración", corto(d.observaciones, 320)]] as [string, string][]) : []),
  ];
  titulo("Otros datos de la semana");
  autoTable(doc, {
    startY: y,
    body: otros.map(([a, b]) => [a, limpio(b)]),
    theme: "plain",
    margin: { left: M, right: M, bottom: 16 },
    styles: { font: "helvetica", fontSize: 8.8, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, textColor: TINTA, lineColor: LINEA, lineWidth: { bottom: 0.2 }, valign: "top" },
    columnStyles: { 0: { cellWidth: 46, textColor: GRIS }, 1: { fontStyle: "normal" } },
    didParseCell: (c) => {
      if (c.column.index === 1 && otros[c.row.index][0] === "Vencimientos por atender" && d.porVencer.some((v) => v.vencido)) c.cell.styles.textColor = MAL;
    },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  // Firmas: al pie de la página
  if (y > 297 - 48) doc.addPage();
  y = 297 - 32;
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
  for (let n = 1; n <= paginas; n++) {
    doc.setPage(n);
    doc.setDrawColor(...LINEA);
    doc.setLineWidth(0.2);
    doc.line(M, 297 - 13, 210 - M, 297 - 13);
    letra(7.5, false, GRIS);
    doc.text("El detalle está en la hoja de inspección semanal y en los documentos adjuntos.", M, 297 - 8.5);
    doc.text(`Generado el ${fecha(hoyISO())}${paginas > 1 ? ` · ${n}/${paginas}` : ""}`, 210 - M, 297 - 8.5, { align: "right" });
  }
  return new Uint8Array(doc.output("arraybuffer"));
}
