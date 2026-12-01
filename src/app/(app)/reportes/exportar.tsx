"use client";

import { useState } from "react";
import { FileDown, FileSpreadsheet } from "lucide-react";
import { btn } from "@/components/ui";
import type { EstadoRegistro, UnidadIndicador } from "@/lib/types";

export interface FilaReporte {
  empresa: string;
  area: string;
  periodo: string;
  anio: number;
  mes: number;
  indicador: string;
  datos: string;
  resultado: string;
  resultadoNum: number | null;
  unidad: UnidadIndicador;
  variacion: string;
  crecimiento: string;
  complemento: string;
  estado: string;
  /** null = registro diario (Ventas, Marketing): no pasa por validación */
  estadoClave: EstadoRegistro | null;
  responsable: string;
  fechaEnvio: string;
  evidencia: string;
}

const COLUMNAS: { key: keyof FilaReporte; titulo: string; ancho: number }[] = [
  { key: "empresa", titulo: "Empresa", ancho: 24 },
  { key: "area", titulo: "Área", ancho: 16 },
  { key: "periodo", titulo: "Periodo", ancho: 16 },
  { key: "indicador", titulo: "Indicador", ancho: 28 },
  { key: "datos", titulo: "Datos registrados", ancho: 60 },
  { key: "resultado", titulo: "Resultado", ancho: 18 },
  { key: "variacion", titulo: "Variación vs. mes anterior", ancho: 22 },
  { key: "crecimiento", titulo: "Crecimiento", ancho: 14 },
  { key: "complemento", titulo: "Complemento", ancho: 40 },
  { key: "estado", titulo: "Estado", ancho: 12 },
  { key: "responsable", titulo: "Responsable", ancho: 22 },
  { key: "fechaEnvio", titulo: "Fecha de envío", ancho: 14 },
  { key: "evidencia", titulo: "Evidencia", ancho: 40 },
];

const nombreArchivo = (titulo: string, ext: string) =>
  `${titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()}.${ext}`;

function descargar(blob: Blob, nombre: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Logo reducido a 160 px para que el PDF pese poco. */
async function logoDataUrl() {
  const img = new Image();
  img.src = "/logos/flores-icon.png";
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 160;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 160, 160);
  ctx.drawImage(img, 0, 0, 160, 160);
  return c.toDataURL("image/jpeg", 0.9);
}

export function Exportar({ filas, titulo, usuario }: { filas: FilaReporte[]; titulo: string; usuario: string }) {
  const [trabajando, setTrabajando] = useState<"xlsx" | "pdf" | null>(null);
  const generado = new Date().toLocaleString("es-PE", { timeZone: "America/Lima" });

  const excel = async () => {
    setTrabajando("xlsx");
    try {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      wb.creator = "KPIs Las Flores";
      const ws = wb.addWorksheet("Reporte KPIs", { views: [{ state: "frozen", ySplit: 4 }] });
      ws.mergeCells(1, 1, 1, COLUMNAS.length);
      ws.getCell(1, 1).value = "CORPORACIÓN LAS FLORES S.A.C.";
      ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: "FF2E5E4E" } };
      ws.mergeCells(2, 1, 2, COLUMNAS.length);
      ws.getCell(2, 1).value = `${titulo} · Generado por ${usuario} el ${generado}`;
      ws.getCell(2, 1).font = { size: 10, color: { argb: "FF44504B" } };

      const header = ws.getRow(4);
      COLUMNAS.forEach((c, i) => {
        header.getCell(i + 1).value = c.titulo;
        ws.getColumn(i + 1).width = c.ancho;
      });
      header.font = { bold: true, color: { argb: "FFFFFFFF" } };
      header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1A2C27" } };
      header.alignment = { vertical: "middle", wrapText: true };
      header.height = 22;

      filas.forEach((f) => {
        const row = ws.addRow(COLUMNAS.map((c) => f[c.key] as string));
        row.alignment = { vertical: "top", wrapText: true };
        if (f.estadoClave === "observado") row.getCell(10).font = { color: { argb: "FFA51C30" }, bold: true };
        if (f.estadoClave === "validado") row.getCell(10).font = { color: { argb: "FF2F7A43" }, bold: true };
      });
      ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: COLUMNAS.length } };

      const buf = await wb.xlsx.writeBuffer();
      descargar(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), nombreArchivo(titulo, "xlsx"));
    } finally {
      setTrabajando(null);
    }
  };

  const pdf = async () => {
    setTrabajando("pdf");
    try {
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;
      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      const ancho = doc.internal.pageSize.getWidth();
      try {
        doc.addImage(await logoDataUrl(), "JPEG", 36, 22, 42, 42);
      } catch {
        /* sin logo */
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(24, 33, 30);
      doc.text("CORPORACIÓN LAS FLORES S.A.C.", 88, 40);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(68, 80, 75);
      doc.text(titulo, 88, 56);
      doc.setFontSize(8);
      doc.text(`Generado por ${usuario} · ${generado}`, ancho - 36, 40, { align: "right" });
      doc.setDrawColor(226, 168, 30);
      doc.setLineWidth(1.5);
      doc.line(36, 72, ancho - 36, 72);

      const cols = COLUMNAS.filter((c) => !["fechaEnvio", "evidencia", "complemento"].includes(c.key));
      autoTable(doc, {
        startY: 84,
        head: [cols.map((c) => c.titulo)],
        body: filas.map((f) => cols.map((c) => String(f[c.key] ?? ""))),
        styles: { fontSize: 7.2, cellPadding: 3, overflow: "linebreak", textColor: [24, 33, 30] },
        headStyles: { fillColor: [26, 44, 39], textColor: 255, fontStyle: "bold" },
        alternateRowStyles: { fillColor: [248, 248, 245] },
        columnStyles: { 4: { cellWidth: 190 }, 3: { cellWidth: 90 } },
        margin: { left: 36, right: 36 },
        didDrawPage: () => {
          const h = doc.internal.pageSize.getHeight();
          doc.setFontSize(7.5);
          doc.setTextColor(93, 105, 100);
          doc.text("Corporación Las Flores · Sistema de reporte mensual de KPIs", 36, h - 18);
          doc.text(`Página ${doc.getNumberOfPages()}`, ancho - 36, h - 18, { align: "right" });
        },
      });
      doc.save(nombreArchivo(titulo, "pdf"));
    } finally {
      setTrabajando(null);
    }
  };

  return (
    <div className="flex gap-2">
      <button onClick={excel} disabled={!filas.length || !!trabajando} className={btn.secondary}>
        <FileSpreadsheet className="h-4 w-4 text-ok" /> {trabajando === "xlsx" ? "Generando…" : "Excel"}
      </button>
      <button onClick={pdf} disabled={!filas.length || !!trabajando} className={btn.secondary}>
        <FileDown className="h-4 w-4 text-brand" /> {trabajando === "pdf" ? "Generando…" : "PDF"}
      </button>
    </div>
  );
}
