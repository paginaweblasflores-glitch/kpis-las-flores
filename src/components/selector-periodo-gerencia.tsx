"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MESES, MESES_CORTOS } from "@/lib/format";
import { iniciarCarga } from "./barra-carga";
import { cx } from "./ui";

type ModoPeriodo = "mes" | "trimestre" | "anio";

export function SelectorPeriodoGerencia({
  anio,
  mes,
  anios,
  modo,
  trimestre,
}: {
  anio: number;
  mes: number;
  anios: number[];
  modo: ModoPeriodo;
  trimestre: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const contenedor = useRef<HTMLDivElement>(null);
  const [abierto, setAbierto] = useState<ModoPeriodo | null>(null);

  useEffect(() => {
    if (!abierto) return;
    const cerrarFuera = (evento: PointerEvent) => {
      if (evento.target instanceof Node && !contenedor.current?.contains(evento.target)) setAbierto(null);
    };
    const cerrarConEscape = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setAbierto(null);
    };
    document.addEventListener("pointerdown", cerrarFuera);
    document.addEventListener("keydown", cerrarConEscape);
    return () => {
      document.removeEventListener("pointerdown", cerrarFuera);
      document.removeEventListener("keydown", cerrarConEscape);
    };
  }, [abierto]);

  const navegar = (cambios: Record<string, string | null>) => {
    const params = new URLSearchParams(sp.toString());
    for (const [clave, valor] of Object.entries(cambios)) {
      if (valor === null) params.delete(clave);
      else params.set(clave, valor);
    }
    iniciarCarga();
    router.push(`${pathname}?${params.toString()}`);
  };

  const cambiarModo = (nuevo: ModoPeriodo) => {
    setAbierto((actual) => (actual === nuevo ? null : nuevo));
  };

  const elegirMes = (mesElegido: number) => {
    navegar({ vistaPeriodo: "mes", trimestre: null, mes: String(mesElegido) });
    setAbierto(null);
  };
  const elegirTrimestre = (trimestreElegido: number) => {
    navegar({
      vistaPeriodo: "trimestre",
      trimestre: String(trimestreElegido),
      mes: String((trimestreElegido - 1) * 3 + 1),
    });
    setAbierto(null);
  };
  const elegirAnio = (anioElegido: number) => {
    navegar({ vistaPeriodo: "anio", trimestre: null, anio: String(anioElegido), mes: "1" });
    setAbierto(null);
  };
  const trimestres = [1, 2, 3, 4].map((n) => ({
    numero: n,
    etiqueta: MESES_CORTOS.slice((n - 1) * 3, n * 3).join("-").toLowerCase(),
  }));

  return (
    <div ref={contenedor} className="relative flex flex-col items-start">
      <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-white p-1 shadow-card" role="group" aria-label="Tipo de periodo">
        {([
          ["mes", "Mes"],
          ["trimestre", "Trimestral"],
          ["anio", "Años"],
        ] as const).map(([valor, etiqueta]) => (
          <button
            key={valor}
            type="button"
            aria-expanded={abierto === valor}
            onClick={() => cambiarModo(valor)}
            className="h-9 rounded-lg px-3 text-[13px] font-semibold text-ink-2 transition hover:bg-brand-50 hover:text-brand"
          >
            {etiqueta}
          </button>
        ))}
      </div>

      {abierto && (
        <div
          role="group"
          aria-label={abierto === "mes" ? "Meses del año" : abierto === "trimestre" ? "Trimestres" : "Años"}
          className="absolute right-0 top-full z-50 mt-2 flex max-h-[70vh] w-[200px] flex-col gap-1 overflow-y-auto rounded-xl border border-line bg-white p-2 shadow-card"
        >
          {abierto === "mes" && MESES.map((nombre, i) => (
            <button
              key={nombre}
              type="button"
              aria-pressed={modo === "mes" && mes === i + 1}
              onClick={() => elegirMes(i + 1)}
              className={cx(
                "w-full rounded-lg px-3 py-2 text-left text-[13px] font-semibold transition",
                modo === "mes" && mes === i + 1 ? "bg-brand text-white" : "text-ink-2 hover:bg-brand-50 hover:text-brand",
              )}
            >
              {nombre}
            </button>
          ))}
          {abierto === "trimestre" && trimestres.map((opcion) => (
            <button
              key={opcion.numero}
              type="button"
              aria-pressed={modo === "trimestre" && trimestre === opcion.numero}
              onClick={() => elegirTrimestre(opcion.numero)}
              className={cx(
                "w-full rounded-lg px-3 py-2 text-left text-[13px] font-semibold transition",
                modo === "trimestre" && trimestre === opcion.numero ? "bg-brand text-white" : "text-ink-2 hover:bg-brand-50 hover:text-brand",
              )}
            >
              {opcion.etiqueta}
            </button>
          ))}
          {abierto === "anio" && anios.map((opcion) => (
            <button
              key={opcion}
              type="button"
              aria-pressed={modo === "anio" && anio === opcion}
              onClick={() => elegirAnio(opcion)}
              className={cx(
                "w-full rounded-lg px-3 py-2 text-left text-[13px] font-semibold transition",
                modo === "anio" && anio === opcion ? "bg-brand text-white" : "text-ink-2 hover:bg-brand-50 hover:text-brand",
              )}
            >
              {opcion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
