"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { cx } from "./ui";
import { iniciarCarga } from "./barra-carga";

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Rango «de fecha a fecha» con atajos. Las fechas viajan en la URL (?desde=&hasta=). */
export function RangoFechas({ desde, hasta, hoy }: { desde: string; hasta: string; hoy: string }) {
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

  const [y, m, dd] = hoy.split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1, dd));
  const atajos = [
    { label: "Este mes", d: `${hoy.slice(0, 8)}01`, h: hoy },
    { label: "7 días", d: iso(new Date(base.getTime() - 6 * 864e5)), h: hoy },
    { label: "Mes anterior", d: iso(new Date(Date.UTC(y, m - 2, 1))), h: iso(new Date(Date.UTC(y, m - 1, 0))) },
    { label: "Este año", d: `${y}-01-01`, h: hoy },
  ];

  const campo = "h-9 rounded-lg bg-transparent px-2 text-[13.5px] font-medium tabular text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand/30";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-white p-1 shadow-card">
        <CalendarDays className="ml-2 h-4 w-4 text-brand" />
        <label className="sr-only" htmlFor="rango-desde">Desde</label>
        <input id="rango-desde" type="date" value={desde} max={hoy} onChange={(e) => ir(e.target.value, hasta)} className={campo} />
        <span className="text-muted">a</span>
        <label className="sr-only" htmlFor="rango-hasta">Hasta</label>
        <input id="rango-hasta" type="date" value={hasta} max={hoy} onChange={(e) => ir(desde, e.target.value)} className={campo} />
      </div>
      <div className="inline-flex flex-wrap gap-1">
        {atajos.map((a) => {
          const activo = a.d === desde && a.h === hasta;
          return (
            <button
              key={a.label}
              type="button"
              onClick={() => ir(a.d, a.h)}
              aria-pressed={activo}
              className={cx(
                "h-9 rounded-lg px-3 text-[13px] font-semibold transition",
                activo ? "bg-brand text-white" : "bg-white text-ink-2 shadow-card hover:bg-brand-50 hover:text-brand",
              )}
            >
              {a.label}
            </button>
          );
        })}
      </div>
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
