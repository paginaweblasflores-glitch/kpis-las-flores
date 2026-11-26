"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { MESES } from "@/lib/format";
import { Desplegable } from "./desplegable";
import { iniciarCarga } from "./barra-carga";

export function PeriodoSelector({ anio, mes, anios }: { anio: number; mes: number; anios: number[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  const ir = (a: number, m: number) => {
    const p = new URLSearchParams(sp.toString());
    p.set("anio", String(a));
    p.set("mes", String(m));
    iniciarCarga();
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


  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-white p-1 shadow-card">
      <button onClick={() => mover(-1)} aria-label="Mes anterior" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-canvas">
        <ChevronLeft className="h-4 w-4" />
      </button>
      <CalendarDays className="ml-1 h-4 w-4 text-brand" />
      <Desplegable
        variante="plano"
        ariaLabel="Mes"
        value={String(mes)}
        onChange={(v) => ir(anio, Number(v))}
        opciones={MESES.map((n, i) => ({ value: String(i + 1), label: n }))}
        className="w-[118px]"
        anchoMin={160}
      />
      <Desplegable
        variante="plano"
        ariaLabel="Año"
        value={String(anio)}
        onChange={(v) => ir(Number(v), mes)}
        opciones={anios.map((a) => ({ value: String(a), label: String(a) }))}
        className="w-[78px]"
        anchoMin={110}
      />
      <button onClick={() => mover(1)} aria-label="Mes siguiente" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-canvas">
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
