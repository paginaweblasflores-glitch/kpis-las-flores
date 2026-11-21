"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { MESES } from "@/lib/format";

export function PeriodoSelector({ anio, mes, anios }: { anio: number; mes: number; anios: number[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  const ir = (a: number, m: number) => {
    const p = new URLSearchParams(sp.toString());
    p.set("anio", String(a));
    p.set("mes", String(m));
    router.push(`${pathname}?${p.toString()}`);
  };
  const mover = (d: number) => {
    let m = mes + d;
    let a = anio;
    if (m < 1) {
      m = 12;
      a--;
    }
    if (m > 12) {
      m = 1;
      a++;
    }
    ir(a, m);
  };

  const sel =
    "h-9 appearance-none rounded-lg bg-transparent pl-2 pr-1 text-[13.5px] font-semibold text-ink outline-none hover:bg-canvas focus:bg-canvas cursor-pointer";

  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-white p-1 shadow-card">
      <button onClick={() => mover(-1)} aria-label="Mes anterior" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-canvas">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <CalendarDays className="ml-1 h-4 w-4 text-brand" />
      <select aria-label="Mes" value={mes} onChange={(e) => ir(anio, Number(e.target.value))} className={sel}>
        {MESES.map((n, i) => (
          <option key={n} value={i + 1}>
            {n}
          </option>
        ))}
      </select>
      <select aria-label="Año" value={anio} onChange={(e) => ir(Number(e.target.value), mes)} className={sel}>
        {anios.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>
      <button onClick={() => mover(1)} aria-label="Mes siguiente" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-canvas">
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
