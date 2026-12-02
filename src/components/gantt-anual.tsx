import { Flag } from "lucide-react";
import { MESES_CORTOS } from "@/lib/format";
import { partesFecha } from "@/lib/diario";
import { cx } from "./ui";

export type Tono = "ok" | "warn" | "bad" | "brand" | "gris";

export interface BarraGantt {
  desde: string;
  hasta: string;
  tono: Tono;
  /** 0–100: parte llena de la barra */
  avance?: number;
  texto: string;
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

/** Diagrama de Gantt de un año completo (enero a diciembre), con barras, banderas y la línea de hoy. */
export function GanttAnual({ anio, hoy, filas, titulo, ladoTitulo }: { anio: number; hoy: string; filas: FilaGantt[]; titulo: string; ladoTitulo: string }) {
  const a = Date.UTC(anio, 0, 1);
  const total = Date.UTC(anio + 1, 0, 1) - a;
  const pos = (f: string, fin = false) => Math.min(100, Math.max(0, ((Date.parse(f) + (fin ? DIA : 0) - a) / total) * 100));
  const enAnio = (f: string) => partesFecha(f).anio === anio;
  const meses = MESES_CORTOS.map((m, i) => ({ m, izq: ((Date.UTC(anio, i, 1) - a) / total) * 100, ancho: ((Date.UTC(anio, i + 1, 1) - Date.UTC(anio, i, 1)) / total) * 100 }));

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[980px]">
        <div className="grid grid-cols-[230px_minmax(0,1fr)_170px] border-b border-line-2 bg-tint text-[11px] font-semibold uppercase tracking-wider text-muted">
          <div className="px-5 py-2.5">{titulo}</div>
          <div className="relative h-9">
            {meses.map((x, i) => (
              <span
                key={x.m}
                className={cx("absolute inset-y-0 grid place-items-center border-l border-line-2", hoy.startsWith(`${anio}-${String(i + 1).padStart(2, "0")}`) && "bg-gold-50 text-ink")}
                style={{ left: `${x.izq}%`, width: `${x.ancho}%` }}
              >
                {x.m}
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
              {meses.map((x) => (
                <span key={x.m} aria-hidden className="absolute inset-y-0 border-l border-line-2" style={{ left: `${x.izq}%` }} />
              ))}
              {f.barras
                .filter((b) => partesFecha(b.desde).anio <= anio && partesFecha(b.hasta).anio >= anio && b.hasta >= b.desde)
                .map((b, i) => {
                  const izq = pos(b.desde);
                  return (
                    <div
                      key={i}
                      role="img"
                      aria-label={b.texto}
                      title={b.texto}
                      className={cx("absolute top-[30px] h-4 overflow-hidden rounded", SUAVE[b.tono])}
                      style={{ left: `${izq}%`, width: `${Math.max(0.4, pos(b.hasta, true) - izq)}%` }}
                    >
                      <div className={cx("h-full", FONDO[b.tono])} style={{ width: `${b.avance ?? 100}%` }} />
                    </div>
                  );
                })}
              {f.banderas
                .filter((b) => enAnio(b.fecha))
                .map((b, i) => (
                  <span key={i} role="img" aria-label={b.texto} title={b.texto} className={cx("absolute top-[9px] z-[1]", TEXTO[b.tono])} style={{ left: `min(${pos(b.fecha)}%, 100% - 18px)` }}>
                    <Flag className="h-[18px] w-[18px]" strokeWidth={2} fill={b.hueca ? "white" : "currentColor"} />
                  </span>
                ))}
              {enAnio(hoy) && <span aria-hidden className="absolute inset-y-0 z-[2] w-[2px] bg-gold" style={{ left: `${pos(hoy)}%` }} />}
            </div>
            <div className="px-4 py-2 text-[12.5px]">{f.lado}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Leyenda de colores y banderas. */
export function LeyendaGantt({ items }: { items: { tono: Tono; tipo: "barra" | "bandera" | "hueca"; texto: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line-2 px-5 py-3 text-[12.5px] text-ink-2">
      {items.map((x) => (
        <li key={x.texto} className="inline-flex items-center gap-1.5">
          {x.tipo === "barra" ? <span className={cx("h-3 w-5 rounded", FONDO[x.tono])} /> : <Flag className={cx("h-4 w-4", TEXTO[x.tono])} fill={x.tipo === "hueca" ? "white" : "currentColor"} />}
          {x.texto}
        </li>
      ))}
      <li className="inline-flex items-center gap-1.5">
        <span className="h-4 w-[2px] bg-gold" /> Hoy
      </li>
    </ul>
  );
}
