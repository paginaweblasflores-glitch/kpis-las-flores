import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { SemaforoBadge, cx } from "./ui";
import type { Semaforo } from "@/lib/kpi";

export interface MesCifra {
  mes: string;
  valor: number | null;
  /** Valor ya abreviado: «8.7k», «—» */
  texto: string;
}

/** Seis meses de un vistazo: la altura compara y el número queda escrito debajo. */
function BarrasMes({ meses, oscuro }: { meses: MesCifra[]; oscuro?: boolean }) {
  const max = Math.max(...meses.map((m) => m.valor ?? 0), 0);
  return (
    <dl className="mt-4 grid grid-cols-6 gap-1.5">
      {meses.map((m, i) => {
        const ultimo = i === meses.length - 1;
        return (
          <div key={m.mes} className="flex min-w-0 flex-col text-center">
            <div aria-hidden className={cx("flex items-end border-b", max > 0 && "h-12", oscuro ? "border-white/20" : "border-line")}>
              {m.valor !== null && m.valor > 0 && (
                <span
                  className={cx("block w-full rounded-t-[3px]", oscuro ? (ultimo ? "bg-white" : "bg-white/35") : ultimo ? "bg-brand" : "bg-brand-200")}
                  style={{ height: `${Math.max(6, (m.valor / max) * 100)}%` }}
                />
              )}
            </div>
            <dt className={cx("mt-1.5 text-[12px]", oscuro ? "text-white/75" : "text-muted")}>{m.mes}</dt>
            <dd className={cx("truncate text-[12px] font-semibold tabular", oscuro ? "text-white" : "text-ink-2")}>{m.texto}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/**
 * Tarjeta de cifra. No todas pesan igual: «principal» va en petróleo profundo y con el número más grande;
 * las demás, en blanco. Una sola principal por grupo.
 */
export function Cifra({
  nombre,
  nota,
  icono,
  valor,
  sinDato,
  cambio,
  extra,
  semaforo,
  meses,
  href,
  principal,
  className,
}: {
  nombre: string;
  nota?: string;
  icono?: React.ReactNode;
  valor: string;
  sinDato?: boolean;
  cambio?: { texto: string; favorable: boolean | null; variacion: number | null } | null;
  extra?: string | null;
  semaforo?: Semaforo | null;
  meses?: MesCifra[];
  href?: string;
  principal?: boolean;
  className?: string;
}) {
  const Flecha = !cambio?.variacion ? Minus : cambio.variacion > 0 ? ArrowUpRight : ArrowDownRight;
  const tono = !cambio
    ? ""
    : cambio.favorable === null
      ? principal
        ? "bg-white/15 text-white"
        : "bg-card-2 text-ink-2"
      : principal
        ? cambio.favorable
          ? "bg-white text-ok"
          : "bg-white text-bad"
        : cambio.favorable
          ? "bg-ok-50 text-ok"
          : "bg-bad-50 text-bad";
  const clase = cx(
    "flex h-full flex-col rounded-card border p-5 shadow-card transition-[border-color,box-shadow] duration-150",
    principal ? "border-deep bg-deep text-white" : "border-line bg-card",
    href && (principal ? "hover:shadow-pop" : "hover:border-brand-400 hover:shadow-pop"),
    className,
  );
  const cuerpo = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cx("text-[14px] leading-snug font-semibold", principal ? "text-white" : "text-ink")}>{nombre}</p>
          {nota && <p className={cx("mt-0.5 text-[13px]", principal ? "text-white/75" : "text-muted")}>{nota}</p>}
        </div>
        {semaforo ? <SemaforoBadge s={semaforo} /> : icono && <span className={cx("grid size-9 shrink-0 place-items-center rounded-lg", principal ? "bg-white/15 text-white" : "bg-brand-50 text-brand")}>{icono}</span>}
      </div>
      <p
        className={cx(
          "mt-3 leading-none font-bold tracking-[-0.025em] tabular",
          sinDato ? "text-[18px] font-semibold tracking-normal" : principal ? "text-[36px]" : "text-[28px]",
          principal ? "text-white" : sinDato ? "text-muted" : "text-ink",
        )}
      >
        {valor}
      </p>
      {(cambio || extra) && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
          {cambio && (
            <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold tabular", tono)}>
              <Flecha className="size-3.5" aria-hidden /> {cambio.texto}
            </span>
          )}
          {extra && <span className={principal ? "text-white/80" : "text-muted"}>{extra}</span>}
        </p>
      )}
      {meses && (
        <div className="mt-auto">
          <BarrasMes meses={meses} oscuro={principal} />
        </div>
      )}
    </>
  );
  return href ? (
    <Link href={href} className={clase}>
      {cuerpo}
    </Link>
  ) : (
    <div className={clase}>{cuerpo}</div>
  );
}
