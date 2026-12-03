import { Flag } from "lucide-react";
import { MESES_CORTOS } from "@/lib/format";
import { finDeMes, partesFecha, semanaDe } from "@/lib/diario";
import { cx } from "./ui";

export type Tono = "ok" | "warn" | "bad" | "brand" | "gris";

export interface BarraGantt {
  desde: string;
  hasta: string;
  tono: Tono;
  /** 0–100: parte llena de la barra */
  avance?: number;
  texto: string;
  /** Color propio (fase del proyecto); si no, el del tono */
  color?: string;
}

export interface BanderaGantt {
  fecha: string;
  tono: Tono;
  /** Contorno: aún no ocurre */
  hueca?: boolean;
  texto: string;
}

export interface FilaGantt {
  id: string;
  nombre: string;
  sub?: string;
  /** Fila principal (proyecto) o secundaria (etapa) */
  principal?: boolean;
  barras: BarraGantt[];
  banderas: BanderaGantt[];
  /** Columna derecha: tiempo restante, avance… */
  lado: React.ReactNode;
}

const FONDO: Record<Tono, string> = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", brand: "bg-brand", gris: "bg-faint" };
const SUAVE: Record<Tono, string> = { ok: "bg-ok/20", warn: "bg-warn/25", bad: "bg-bad/25", brand: "bg-brand/20", gris: "bg-faint/30" };
const TEXTO: Record<Tono, string> = { ok: "text-ok", warn: "text-warn", bad: "text-bad", brand: "text-brand", gris: "text-muted" };

const DIA = 864e5;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

type Escala = "dia" | "semana" | "mes";

/** Elige cómo se ve un periodo: hasta 45 días, por día; hasta 8 meses, por semana; más largo, por mes. */
export function escalaPara(desde: string, hasta: string): { escala: Escala; desde: string; hasta: string } {
  const dias = (Date.parse(hasta) - Date.parse(desde)) / DIA + 1;
  const escala: Escala = dias <= 45 ? "dia" : dias <= 245 ? "semana" : "mes";
  if (escala !== "mes") return { escala, desde: semanaDe(desde).lunes, hasta: semanaDe(hasta).domingo };
  const b = partesFecha(hasta);
  return { escala, desde: `${desde.slice(0, 8)}01`, hasta: finDeMes(b.anio, b.mes) };
}

/** Columnas de días o semanas, y la fila de meses que va encima. */
function columnas(desde: string, hasta: string, escala: Escala) {
  const a = Date.parse(desde);
  const total = Date.parse(hasta) + DIA - a;
  const pct = (t: number) => (t / total) * 100;
  const { anio: y0, mes: m0 } = partesFecha(desde);
  const varios = y0 !== partesFecha(hasta).anio;
  const meses: { id: string; texto: string; izq: number; ancho: number; hoy: (h: string) => boolean }[] = [];
  for (let k = m0 - 1; Date.UTC(y0, k, 1) < a + total; k++) {
    const ini = Math.max(a, Date.UTC(y0, k, 1));
    const fin = Math.min(a + total, Date.UTC(y0, k + 1, 1));
    const { anio, mes } = partesFecha(iso(Date.UTC(y0, k, 1)));
    const corto = MESES_CORTOS[mes - 1];
    const largo = varios || escala !== "mes" ? `${corto} ${anio}` : corto;
    meses.push({ id: `${anio}-${mes}`, texto: pct(fin - ini) < 5 ? "" : pct(fin - ini) < 9 ? corto : largo, izq: pct(ini - a), ancho: pct(fin - ini), hoy: (h) => h.startsWith(`${anio}-${String(mes).padStart(2, "0")}`) });
  }
  const paso = escala === "dia" ? DIA : 7 * DIA;
  const celdas =
    escala === "mes"
      ? []
      : Array.from({ length: Math.round(total / paso) }, (_, n) => {
          const t = a + n * paso;
          const d = new Date(t);
          return { id: iso(t), hasta: iso(t + paso - DIA), texto: String(d.getUTCDate()), finde: escala === "dia" && [0, 6].includes(d.getUTCDay()), izq: pct(t - a), ancho: pct(paso) };
        });
  return { meses, celdas, a, total };
}

/** Diagrama de Gantt de un periodo, por días, semanas o meses, con barras, banderas y la línea de hoy. */
export function Gantt({ desde, hasta, escala, hoy, filas, titulo, ladoTitulo }: { desde: string; hasta: string; escala: Escala; hoy: string; filas: FilaGantt[]; titulo: string; ladoTitulo: string }) {
  const { meses, celdas, a, total } = columnas(desde, hasta, escala);
  const pos = (f: string, fin = false) => Math.min(100, Math.max(0, ((Date.parse(f) + (fin ? DIA : 0) - a) / total) * 100));
  const visible = (f: string) => f >= desde && f <= hasta;
  const rejilla = escala === "mes" ? meses : celdas;

  return (
    <div className="overflow-x-auto">
      <div style={{ minWidth: escala === "mes" ? 980 : 400 + celdas.length * 18 }}>
        <div className="grid grid-cols-[230px_minmax(0,1fr)_170px] items-center border-b border-line-2 bg-tint text-[11px] font-semibold uppercase tracking-wider text-muted">
          <div className="px-5 py-2.5">{titulo}</div>
          <div className={cx("relative", celdas.length ? "h-14" : "h-9")}>
            {meses.map((x) => (
              <span
                key={x.id}
                className={cx("absolute top-0 grid place-items-center border-l border-line-2", celdas.length ? "h-7" : "h-9", !celdas.length && x.hoy(hoy) && "bg-gold-50 text-ink")}
                style={{ left: `${x.izq}%`, width: `${x.ancho}%` }}
              >
                {x.texto}
              </span>
            ))}
            {celdas.map((x) => (
              <span
                key={x.id}
                className={cx(
                  "absolute top-7 grid h-7 place-items-center border-l border-t border-line-2 tabular tracking-normal",
                  x.finde && "bg-line-2/70",
                  hoy >= x.id && hoy <= x.hasta && "bg-gold-50 text-ink",
                )}
                style={{ left: `${x.izq}%`, width: `${x.ancho}%` }}
              >
                {x.texto}
              </span>
            ))}
          </div>
          <div className="px-4 py-2.5">{ladoTitulo}</div>
        </div>

        {filas.map((f) => (
          <div key={f.id} className={cx("grid grid-cols-[230px_minmax(0,1fr)_170px] items-center border-b border-line-2 last:border-0", f.principal && "bg-tint/60")}>
            <div className={cx("min-w-0 py-3 pr-3", f.principal === false ? "pl-9" : "pl-5")}>
              <p className={cx("text-[13.5px] text-ink", f.principal === false ? "font-medium" : "font-semibold")}>{f.nombre}</p>
              {f.sub && <p className="text-[11.5px] text-muted">{f.sub}</p>}
            </div>
            <div className="relative h-[58px]">
              {rejilla.map((x) => (
                <span key={x.id} aria-hidden className={cx("absolute inset-y-0 border-l border-line-2", "finde" in x && x.finde && "bg-line-2/50")} style={{ left: `${x.izq}%`, width: `${x.ancho}%` }} />
              ))}
              {f.barras
                .filter((b) => b.desde <= hasta && b.hasta >= desde && b.hasta >= b.desde)
                .map((b, i) => {
                  const izq = pos(b.desde);
                  return (
                    <div
                      key={i}
                      role="img"
                      aria-label={b.texto}
                      title={b.texto}
                      className={cx("absolute top-[30px] h-4 overflow-hidden rounded", !b.color && SUAVE[b.tono])}
                      style={{ left: `${izq}%`, width: `${Math.max(0.4, pos(b.hasta, true) - izq)}%`, background: b.color ? `${b.color}30` : undefined }}
                    >
                      <div className={cx("h-full", !b.color && FONDO[b.tono])} style={{ width: `${b.avance ?? 100}%`, background: b.color }} />
                    </div>
                  );
                })}
              {f.banderas
                .filter((b) => visible(b.fecha))
                .map((b, i) => (
                  <span key={i} role="img" aria-label={b.texto} title={b.texto} className={cx("absolute top-[9px] z-[1]", TEXTO[b.tono])} style={{ left: `min(${pos(b.fecha)}%, 100% - 18px)` }}>
                    <Flag className="h-[18px] w-[18px]" strokeWidth={2} fill={b.hueca ? "white" : "currentColor"} />
                  </span>
                ))}
              {visible(hoy) && <span aria-hidden className="absolute inset-y-0 z-[2] w-[2px] bg-gold" style={{ left: `${(pos(hoy) + pos(hoy, true)) / 2}%` }} />}
            </div>
            <div className="px-4 py-2 text-[12.5px]">{f.lado}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Leyenda de colores y banderas. */
export function LeyendaGantt({ items }: { items: { tono: Tono; tipo: "barra" | "bandera" | "hueca"; texto: string; color?: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line-2 px-5 py-3 text-[12.5px] text-ink-2">
      {items.map((x) => (
        <li key={x.texto} className="inline-flex items-center gap-1.5">
          {x.tipo === "barra" ? <span className={cx("h-3 w-5 rounded", !x.color && FONDO[x.tono])} style={{ background: x.color }} /> : <Flag className={cx("h-4 w-4", TEXTO[x.tono])} fill={x.tipo === "hueca" ? "white" : "currentColor"} />}
          {x.texto}
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5">
        <span className="h-4 w-[2px] bg-gold" /> Hoy
      </li>
    </ul>
  );
}
