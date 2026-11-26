import Link from "next/link";
import { Sparkline } from "./charts";
import { EstadoBadge, SemaforoBadge, Tendencia, cx } from "./ui";
import { NO_CALCULABLE, fmtNumero, fmtPct, fmtVariacion } from "@/lib/format";
import type { Resultado } from "@/lib/kpi";
import type { Indicador } from "@/lib/types";

export function textoPrincipal(r: Resultado) {
  if (r.principal !== null) return fmtNumero(r.principal, r.unidad);
  if (r.disponibilidad === "pendiente") return "Pendiente";
  if (r.disponibilidad === "parcial") return "Incompleto";
  return NO_CALCULABLE;
}

/** Texto del cambio frente al mes anterior. */
export function textoCambio(r: Resultado) {
  if (r.unidad === "porcentaje" || r.unidad === "rating") return fmtVariacion(r.variacion, r.unidad);
  return fmtPct(r.crecimiento);
}

export function KpiCard({
  indicador,
  resultado,
  serie,
  color,
  href,
  compacto,
  etiqueta,
  sinTitulo,
}: {
  indicador: Indicador;
  resultado: Resultado;
  serie?: (number | null)[];
  color?: string;
  href?: string;
  compacto?: boolean;
  etiqueta?: string;
  /** Oculta el nombre cuando la tarjeta ya está bajo un encabezado con el mismo nombre */
  sinTitulo?: boolean;
}) {
  const r = resultado;
  const sinValor = r.principal === null;
  const cuerpo = (
    <div className={cx("flex h-full flex-col rounded-2xl border border-line bg-card p-4 shadow-card transition", href && "hover:border-brand-200 hover:shadow-md")}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {!sinTitulo && <h3 className="text-[14.5px] font-semibold leading-snug text-ink">{indicador.nombre}</h3>}
          {etiqueta && <p className="text-[12.5px] text-muted">{etiqueta}</p>}
        </div>
        <SemaforoBadge s={r.semaforo} />
      </div>

      <div className="mt-2.5 flex flex-wrap items-end gap-x-2.5 gap-y-1">
        <p
          className={cx(
            "tabular font-bold tracking-tight",
            compacto ? "text-[22px]" : "text-[26px]",
            sinValor ? "text-[20px] text-muted" : "text-ink",
          )}
        >
          {textoPrincipal(r)}
        </p>
        {!sinValor && (
          <Tendencia texto={textoCambio(r)} favorable={r.favorable} cambio={r.variacion} className="mb-1" />
        )}
      </div>
      <p className="mt-0.5 min-h-[18px] text-[12px] text-muted">
        {r.motivo ?? r.detalle ?? (sinValor ? "" : r.unidad !== "porcentaje" && r.variacion !== null ? `${fmtVariacion(r.variacion, r.unidad)} vs. mes anterior` : "vs. mes anterior")}
      </p>

      {!compacto && r.extras.length > 0 && (
        <dl className="mt-3 space-y-1.5 border-t border-line-2 pt-3">
          {r.extras.map((x) => (
            <div key={x.label} className="flex items-center justify-between gap-2 text-[12.5px]">
              <dt className="text-ink-2">{x.label}</dt>
              <dd className="flex items-center gap-1.5 font-semibold tabular text-ink">
                {x.texto ?? fmtNumero(x.valor, x.unidad === "posicion" ? "posicion" : x.unidad)}
                {x.variacion !== undefined && x.variacion !== null && x.variacion !== 0 && (
                  <span className={cx("text-[11px]", x.favorable ? "text-ok" : x.favorable === false ? "text-bad" : "text-muted")}>
                    ({fmtVariacion(x.variacion, x.unidad === "posicion" ? "numero" : x.unidad)})
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {!compacto && r.desglose.length > 0 && (
        <dl className="mt-3 space-y-1.5 border-t border-line-2 pt-3">
          {r.desglose.map((d) => (
            <div key={d.label} className="flex items-center justify-between gap-2 text-[12.5px]">
              <dt className="text-ink-2">{d.label}</dt>
              <dd className="flex items-center gap-1.5 font-semibold tabular text-ink">
                {d.valor === null ? <span className="font-normal text-muted">{d.detalle ?? "—"}</span> : fmtNumero(d.valor, d.unidad)}
                {d.valor !== null && (d.crecimiento !== null || d.variacion !== null) && (
                  <span className="text-[11px] font-medium text-muted">
                    {d.unidad === "porcentaje" ? fmtVariacion(d.variacion, "porcentaje") : `${fmtVariacion(d.variacion, d.unidad)} · ${fmtPct(d.crecimiento)}`}
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-auto pt-3">
        {serie && <Sparkline valores={serie} color={color} />}
        <div className="mt-1 flex items-center justify-between">
          <EstadoBadge estado={r.estado} />
          {r.meta?.activo && (
            <span className="text-[11.5px] text-muted">
              Meta {r.meta.operador} {fmtNumero(r.meta.meta, r.unidad)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full">
      {cuerpo}
    </Link>
  ) : (
    cuerpo
  );
}
