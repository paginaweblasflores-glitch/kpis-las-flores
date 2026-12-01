"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { MESES } from "@/lib/format";
import { cx } from "./ui";
import { iniciarCarga } from "./barra-carga";

const DIAS = ["L", "M", "M", "J", "V", "S", "D"];
const dos = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${dos(m)}-${dos(d)}`;

/**
 * Elegir el mes y el día a registrar. Abre en el mes de la fecha elegida;
 * los días con registros llevan un punto. No deja elegir días futuros.
 */
export function SelectorFecha({ fecha, hoy, marcados }: { fecha: string; hoy: string; marcados: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [abierto, setAbierto] = useState(false);
  const [fy, fm] = fecha.split("-").map(Number);
  const [vista, setVista] = useState({ y: fy, m: fm });
  const ref = useRef<HTMLDivElement>(null);
  const conRegistro = new Set(marcados);
  const [hy, hm] = hoy.split("-").map(Number);

  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setAbierto(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("keydown", esc);
    };
  }, [abierto]);

  const ir = (f: string) => {
    setAbierto(false);
    if (f === fecha) return;
    const p = new URLSearchParams(sp.toString());
    if (f === hoy) p.delete("fecha");
    else p.set("fecha", f);
    iniciarCarga();
    router.push(`${pathname}${p.size ? `?${p.toString()}` : ""}`);
  };

  const mover = (d: number) =>
    setVista((v) => {
      const t = v.y * 12 + (v.m - 1) + d;
      return { y: Math.floor(t / 12), m: (t % 12) + 1 };
    });
  const puedeAvanzar = vista.y * 12 + vista.m < hy * 12 + hm;

  const diasMes = new Date(Date.UTC(vista.y, vista.m, 0)).getUTCDate();
  const inicio = (new Date(Date.UTC(vista.y, vista.m - 1, 1)).getUTCDay() + 6) % 7; // lunes = 0
  const celdas: (number | null)[] = [...Array(inicio).fill(null), ...Array.from({ length: diasMes }, (_, i) => i + 1)];

  const etiqueta = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(fy, fm - 1, Number(fecha.slice(8)))));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setVista({ y: fy, m: fm });
          setAbierto((v) => !v);
        }}
        aria-haspopup="dialog"
        aria-expanded={abierto}
        className={cx(
          "inline-flex h-10 items-center gap-2 rounded-xl border-[1.5px] bg-white px-3.5 text-[14px] font-semibold text-ink shadow-card transition hover:border-brand",
          abierto ? "border-brand" : "border-line",
        )}
      >
        <CalendarDays className="h-4 w-4 text-brand" />
        {fecha === hoy ? `Hoy · ${etiqueta}` : etiqueta}
        <ChevronDown className={cx("h-4 w-4 text-muted transition", abierto && "rotate-180")} />
      </button>

      {abierto && (
        <div role="dialog" aria-label="Elegir fecha" className="absolute right-0 top-[calc(100%+6px)] z-30 w-[292px] rounded-2xl border border-line bg-white p-3 shadow-pop">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" onClick={() => mover(-1)} aria-label="Mes anterior" className="grid h-8 w-8 place-items-center rounded-lg text-ink-2 hover:bg-canvas">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="text-[14px] font-semibold text-ink">
              {MESES[vista.m - 1]} {vista.y}
            </p>
            <button
              type="button"
              onClick={() => mover(1)}
              disabled={!puedeAvanzar}
              aria-label="Mes siguiente"
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-2 hover:bg-canvas disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {DIAS.map((d, i) => (
              <span key={i} className="py-1 text-[11.5px] font-semibold text-muted">
                {d}
              </span>
            ))}
            {celdas.map((d, i) => {
              if (d === null) return <span key={`v${i}`} />;
              const f = iso(vista.y, vista.m, d);
              const futuro = f > hoy;
              const elegido = f === fecha;
              return (
                <button
                  key={f}
                  type="button"
                  disabled={futuro}
                  onClick={() => ir(f)}
                  aria-current={elegido ? "date" : undefined}
                  className={cx(
                    "relative grid h-9 place-items-center rounded-lg text-[13.5px] tabular transition",
                    elegido ? "bg-brand font-bold text-white" : futuro ? "text-faint" : "text-ink hover:bg-brand-50",
                    f === hoy && !elegido && "font-bold text-brand ring-1 ring-inset ring-brand-200",
                  )}
                >
                  {d}
                  {conRegistro.has(f) && <span className={cx("absolute bottom-1 h-1 w-1 rounded-full", elegido ? "bg-gold" : "bg-ok")} />}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-line-2 pt-2 text-[12px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-ok" /> Con registros
            </span>
            <button type="button" onClick={() => ir(hoy)} className="rounded-lg px-2 py-1 text-[13px] font-semibold text-brand hover:bg-brand-50">
              Hoy
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
