"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { cx } from "./ui";
import { SelectorVista } from "./selector-vista";
import { parteDeRango, type Vista } from "@/lib/periodo";
import { iniciarCarga } from "./barra-carga";

/** Periodo por Mes, Bimestre, Trimestre o Año y, al lado, fechas exactas. Viajan en la URL (?desde=&hasta=). */
export function RangoFechas({ desde, hasta, hoy, vistas }: { desde: string; hasta: string; hoy: string; vistas?: Vista[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  const ir = (d: string, h: string) => {
    if (!d || !h) return;
    const p = new URLSearchParams(sp.toString());
    p.set("desde", d <= h ? d : h);
    p.set("hasta", d <= h ? h : d);
    iniciarCarga();
    router.push(`${pathname}?${p.toString()}`);
  };

  const parte = parteDeRango(desde, hasta, hoy, sp.get("vista"), vistas);
  const campo = "h-9 rounded-lg bg-transparent px-2 text-[13.5px] font-medium tabular text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand/30";

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <SelectorVista anio={parte?.anio ?? Number(desde.slice(0, 4))} vista={parte?.vista ?? null} n={parte?.n ?? 1} hoy={hoy} modo="rango" vistas={vistas} />
      {/* Gerencia solo elige por periodo: sin fechas exactas */}
      {!vistas && <div className={cx("inline-flex items-center gap-1 rounded-xl border bg-white p-1 shadow-card", parte ? "border-line" : "border-brand ring-1 ring-brand/30")}>
        <CalendarDays className="ml-2 h-4 w-4 text-brand" />
        <span className="ml-1 hidden text-[12.5px] font-medium text-muted sm:inline">Fechas exactas</span>
        <label className="sr-only" htmlFor="rango-desde">Desde</label>
        <input id="rango-desde" type="date" value={desde} max={hoy} onChange={(e) => ir(e.target.value, hasta)} className={campo} />
        <span className="text-muted">a</span>
        <label className="sr-only" htmlFor="rango-hasta">Hasta</label>
        <input id="rango-hasta" type="date" value={hasta} max={hoy} onChange={(e) => ir(desde, e.target.value)} className={campo} />
      </div>}
    </div>
  );
}

/** Descarga la vista actual como PDF con el diálogo de impresión del navegador. */
export function BotonPdf({ className, icono }: { className?: string; icono?: React.ReactNode }) {
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      {icono} Descargar PDF
    </button>
  );
}
