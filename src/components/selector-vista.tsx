"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { VISTAS, mesesDeParte, nombreParte, parteDelMes, partesDe, rangoDeParte, type Vista } from "@/lib/periodo";
import { iniciarCarga } from "./barra-carga";
import { cx } from "./ui";

/**
 * Periodo en dos clics: Mes, Bimestre, Trimestre, Semestre o Año, y debajo la parte del año.
 * modo «rango»: escribe ?desde=&hasta= (Indicadores); modo «periodo»: ?vista=&n=&anio= (Panel, Reportes).
 * vista null = rango a mano que no coincide con ninguna parte.
 */
export function SelectorVista({
  anio,
  vista,
  n,
  hoy,
  modo,
  anioMinimo = 2025,
  vistas,
}: {
  anio: number;
  vista: Vista | null;
  n: number;
  hoy: string;
  modo: "rango" | "periodo";
  anioMinimo?: number;
  /** Vistas que se ofrecen (Gerencia: Trimestre, Semestre y Año) */
  vistas?: Vista[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const anioHoy = Number(hoy.slice(0, 4));
  const mesHoy = Number(hoy.slice(5, 7));
  const empezo = (a: number, v: Vista, k: number) => a < anioHoy || mesesDeParte(v, k)[0] <= mesHoy;

  const ir = (a: number, v: Vista, k: number) => {
    // Una parte que aún no empieza se cambia por la que está en curso
    if (!empezo(a, v, k)) k = parteDelMes(v, mesHoy);
    const p = new URLSearchParams(sp.toString());
    for (const x of ["vistaPeriodo", "trimestre", "mes"]) p.delete(x);
    if (modo === "rango") {
      const r = rangoDeParte(a, v, k, hoy);
      p.set("desde", r.desde);
      p.set("hasta", r.hasta);
      p.set("vista", v);
      for (const x of ["n", "anio"]) p.delete(x);
    } else {
      p.set("vista", v);
      p.set("n", String(k));
      p.set("anio", String(a));
    }
    iniciarCarga();
    router.push(`${pathname}?${p.toString()}`);
  };

  const v = vista ?? "mes";
  // Al cambiar de vista se queda en la parte que contiene el último mes elegido (lo más reciente)
  const mesRef = vista ? mesesDeParte(vista, n).at(-1)! : anio === anioHoy ? mesHoy : 12;
  const pestana = "h-9 rounded-lg px-3.5 text-[14px] font-semibold transition";
  const flecha = "grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-canvas disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="mr-auto flex min-w-0 max-w-full flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center rounded-xl border border-line bg-white p-1 shadow-card" role="group" aria-label="Año">
          <button type="button" aria-label="Año anterior" disabled={anio <= anioMinimo} onClick={() => ir(anio - 1, v, vista ? n : 1)} className={flecha}>
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[52px] text-center text-[16px] font-bold tabular text-ink">{anio}</span>
          <button type="button" aria-label="Año siguiente" disabled={anio >= anioHoy} onClick={() => ir(anio + 1, v, vista ? n : 1)} className={flecha}>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="scroll-fino inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-line bg-card p-1 shadow-card" role="group" aria-label="Ver por">
          {VISTAS.filter((x) => !vistas || vistas.includes(x.vista)).map((x) => {
            const activo = vista === x.vista;
            return (
              <button
                key={x.vista}
                type="button"
                aria-pressed={activo}
                onClick={() => ir(anio, x.vista, parteDelMes(x.vista, mesRef))}
                className={cx(pestana, activo ? "bg-brand text-white shadow-sm" : "text-ink-2 hover:bg-brand-50 hover:text-brand")}
              >
                {x.label}
              </button>
            );
          })}
        </div>
      </div>
      {vista && vista !== "anio" && (
        <div className="flex flex-wrap gap-1" role="group" aria-label={`Elegir ${VISTAS.find((x) => x.vista === vista)!.label.toLowerCase()}`}>
          {Array.from({ length: partesDe(vista) }, (_, i) => i + 1).map((k) => {
            const activo = k === n;
            const futuro = !empezo(anio, vista, k);
            return (
              <button
                key={k}
                type="button"
                disabled={futuro}
                aria-pressed={activo}
                onClick={() => ir(anio, vista, k)}
                className={cx(
                  "h-8 rounded-lg px-2.5 text-[13px] font-semibold transition",
                  activo ? "bg-brand-50 text-brand ring-1 ring-inset ring-brand/40" : "bg-white text-ink-2 shadow-card hover:bg-brand-50 hover:text-brand",
                  futuro && "cursor-not-allowed opacity-40 hover:bg-white hover:text-ink-2",
                )}
              >
                {nombreParte(vista, k)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
