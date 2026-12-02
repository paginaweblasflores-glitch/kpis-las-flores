import { Check } from "lucide-react";
import { claveOpcion, partesFecha, preciosEn, tiempoEntre, vencimientosA, type EstadoVencimiento } from "@/lib/diario";
import { MESES_CORTOS, fmtNumero } from "@/lib/format";
import { cx } from "./ui";
import type { ItemsCaptura, Movimiento } from "@/lib/types";

type Movs = Pick<Movimiento, "fecha" | "tipo" | "valores">[];

const ESTADO: Record<EstadoVencimiento, { label: string; cls: string }> = {
  vigente: { label: "Vigente", cls: "bg-ok-50 text-ok" },
  por_vencer: { label: "Por vencer", cls: "bg-warn-50 text-warn" },
  vencido: { label: "Vencido", cls: "bg-bad-50 text-bad" },
  sin_fecha: { label: "Sin fecha", cls: "bg-line-2 text-ink-2" },
};

const fecha = (f: string) => {
  const { anio, mes, dia } = partesFecha(f);
  return `${dia} ${MESES_CORTOS[mes - 1].toLowerCase()}. ${anio}`;
};

/** Estado de cada certificado o servicio. El diagrama del año está en el módulo Cronograma. */
export function CronogramaVencimientos({ it, movs, hoy }: { it: ItemsCaptura; movs: Movs; hoy: string }) {
  const filas = vencimientosA(it, movs, hoy);
  if (!filas.length) return <p className="text-[13.5px] text-muted">Aún no hay vencimientos en la lista.</p>;
  return (
    <ul className="divide-y divide-line-2 rounded-xl border border-line-2">
      {filas.map((x) => (
        <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5 text-[13.5px]">
          <span className="min-w-0 flex-1 font-medium text-ink">{x.nombre}</span>
          <span className="text-[12.5px] text-muted">
            {!x.vence ? `Cada ${x.meses} meses` : x.estado === "vencido" ? `Venció hace ${tiempoEntre(x.vence, hoy)}` : `Faltan ${tiempoEntre(hoy, x.vence)} · vence ${fecha(x.vence)}`}
          </span>
          <span className={cx("rounded-full px-2 py-0.5 text-[11.5px] font-semibold", ESTADO[x.estado].cls)}>{ESTADO[x.estado].label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Plan anual (capacitaciones): qué se hizo este año y qué falta. */
export function PlanAnual({ it, movs, hoy }: { it: ItemsCaptura; movs: Movs; hoy: string }) {
  const anio = hoy.slice(0, 4);
  const ops = it.opciones ?? [];
  if (!ops.length) return <p className="px-5 py-4 text-[13.5px] text-muted">Aún no hay un plan en la lista.</p>;
  return (
    <ul className="grid grid-cols-1 gap-x-6 px-5 py-3 sm:grid-cols-2">
      {ops.map((o) => {
        const fechas = movs.filter((m) => m.tipo === "registro" && m.fecha.startsWith(anio) && m.fecha <= hoy && m.valores[claveOpcion(o.id)]).map((m) => m.fecha).sort();
        const hecha = fechas.length > 0;
        return (
          <li key={o.id} className="flex items-center gap-2.5 border-b border-line-2 py-2 text-[13.5px]">
            <span className={cx("grid h-5 w-5 shrink-0 place-items-center rounded-full", hecha ? "bg-ok text-white" : "border border-field-line bg-white")}>{hecha && <Check className="h-3 w-3" />}</span>
            <span className={cx("min-w-0 flex-1", hecha ? "text-ink" : "text-ink-2")}>{o.nombre}</span>
            <span className={cx("shrink-0 text-[12.5px]", hecha ? "text-ok" : "text-muted")}>{hecha ? fechas.map(fecha).join(", ") : "Pendiente"}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Último precio de cada producto y cuánto cambió frente al registro anterior. */
export function UltimosPrecios({ it, movs, hasta }: { it: ItemsCaptura; movs: Movs; hasta: string }) {
  const ops = it.opciones ?? [];
  if (!ops.length) return null;
  const actual = preciosEn(it, movs, "0000-00-00", hasta);
  return (
    <ul className="grid grid-cols-1 gap-x-6 rounded-xl border border-line-2 px-3.5 py-1 sm:grid-cols-2">
      {actual.map((x) => {
        // El registro inmediatamente anterior al último
        const antes = x.fecha ? preciosEn(it, movs, x.fecha, hasta).find((y) => y.id === x.id) : undefined;
        const dif = antes?.dif ?? null;
        return (
          <li key={x.id} className="flex items-baseline gap-2 border-b border-line-2 py-2 text-[13.5px]">
            <span className="min-w-0 flex-1 text-ink">{x.nombre}</span>
            {x.precio === null ? (
              <span className="text-[12.5px] text-muted">Sin precio</span>
            ) : (
              <>
                {dif !== null && dif !== 0 && <span className={cx("text-[12px] font-semibold tabular", dif > 0 ? "text-bad" : "text-ok")}>{`${dif > 0 ? "+" : "−"}${fmtNumero(Math.abs(dif), "soles")}`}</span>}
                <span className="font-semibold tabular text-ink">{fmtNumero(x.precio, "soles")}</span>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
