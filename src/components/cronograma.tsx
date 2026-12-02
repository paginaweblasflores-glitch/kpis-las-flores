import { Check } from "lucide-react";
import { claveOpcion, partesFecha, preciosEn, sumarMeses, vencimientosA, type EstadoVencimiento } from "@/lib/diario";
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

/** Cronograma del año: en rojo el mes en que toca renovar, en verde el mes en que se renovó. */
export function CronogramaVencimientos({ it, movs, hoy, compacto }: { it: ItemsCaptura; movs: Movs; hoy: string; compacto?: boolean }) {
  const anio = partesFecha(hoy).anio;
  const filas = vencimientosA(it, movs, hoy);
  if (!filas.length) return <p className="px-5 py-4 text-[13.5px] text-muted">Aún no hay vencimientos en la lista.</p>;

  if (compacto) {
    return (
      <ul className="divide-y divide-line-2 rounded-xl border border-line-2">
        {filas.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5 text-[13.5px]">
            <span className="min-w-0 flex-1 font-medium text-ink">{x.nombre}</span>
            <span className="text-[12.5px] text-muted">{x.vence ? `${x.estado === "vencido" ? "Venció" : "Vence"} ${fecha(x.vence)}` : `Cada ${x.meses} meses`}</span>
            <span className={cx("rounded-full px-2 py-0.5 text-[11.5px] font-semibold", ESTADO[x.estado].cls)}>{ESTADO[x.estado].label}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] text-[12.5px]">
        <thead>
          <tr className="border-b border-line-2 bg-tint text-left text-[11px] uppercase tracking-wider text-muted">
            <th className="px-5 py-2.5 font-semibold">Vencimientos {anio}</th>
            {MESES_CORTOS.map((m) => (
              <th key={m} className="w-[46px] px-1 py-2.5 text-center font-semibold">
                {m}
              </th>
            ))}
            <th className="px-3 py-2.5 font-semibold">Próximo</th>
            <th className="px-3 py-2.5 font-semibold">Estado</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((x) => {
            const renovados = new Set(x.fechas.filter((f) => f.startsWith(`${anio}-`)).map((f) => partesFecha(f).mes));
            const toca = new Set<number>();
            // Desde la última renovación, cada vencimiento que cae en este año
            for (let f = x.vence; f && partesFecha(f).anio <= anio; f = sumarMeses(f, x.meses ?? 12)) if (partesFecha(f).anio === anio) toca.add(partesFecha(f).mes);
            return (
              <tr key={x.id} className="border-b border-line-2 last:border-0">
                <td className="px-5 py-2.5">
                  <p className="font-semibold text-ink">{x.nombre}</p>
                  <p className="text-[11.5px] text-muted">
                    Cada {x.meses} {x.meses === 1 ? "mes" : "meses"}
                    {x.ultima ? ` · última: ${fecha(x.ultima)}` : ""}
                  </p>
                </td>
                {MESES_CORTOS.map((m, i) => (
                  <td key={m} className="px-1 py-2.5">
                    <span
                      title={toca.has(i + 1) ? `${m}: toca renovar` : renovados.has(i + 1) ? `${m}: renovado` : undefined}
                      className={cx("grid h-6 place-items-center rounded-md", toca.has(i + 1) ? "bg-bad text-white" : renovados.has(i + 1) ? "bg-ok text-white" : "bg-canvas")}
                    >
                      {toca.has(i + 1) ? <span className="sr-only">Toca renovar</span> : renovados.has(i + 1) && <Check className="h-3.5 w-3.5" aria-label="Renovado" />}
                    </span>
                  </td>
                ))}
                <td className="whitespace-nowrap px-3 py-2.5 font-medium text-ink">{x.vence ? fecha(x.vence) : "—"}</td>
                <td className="px-3 py-2.5">
                  <span className={cx("whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold", ESTADO[x.estado].cls)}>{ESTADO[x.estado].label}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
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
