import { resultadosEmpresa, type obtenerCatalogo, type obtenerDataset } from "@/lib/data";
import { MESES_CORTOS, fmtCompacto } from "@/lib/format";
import type { Empresa } from "@/lib/types";
import { cx } from "./ui";

/** Un indicador por fila y un mes por columna: el periodo de un vistazo. */
export function TablaMeses({
  cat,
  ds,
  empresa,
  inds,
  periodos,
  conArea = false,
}: {
  cat: Awaited<ReturnType<typeof obtenerCatalogo>>;
  ds: Awaited<ReturnType<typeof obtenerDataset>>;
  empresa: Empresa;
  inds: Awaited<ReturnType<typeof obtenerCatalogo>>["indicadores"];
  periodos: { anio: number; mes: number }[];
  conArea?: boolean;
}) {
  const ultimo = periodos[periodos.length - 1];
  const filas = resultadosEmpresa(cat, ds, empresa, inds, ultimo.anio, ultimo.mes, periodos.length);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[13px]" style={{ minWidth: 260 + periodos.length * 74 }}>
        <thead>
          <tr className="border-b border-line-2 text-left text-[11.5px] uppercase tracking-wider text-muted">
            <th className="sticky left-0 bg-card px-5 py-2.5 font-semibold">Indicador</th>
            {periodos.map((p) => (
              <th key={p.mes} className="px-2 py-2.5 text-right font-semibold">{MESES_CORTOS[p.mes - 1]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((x) => (
            <tr key={x.indicador.id} className="border-b border-line-2 last:border-0 hover:bg-tint">
              <td className="sticky left-0 bg-card px-5 py-2.5">
                <p className="font-medium text-ink">{x.indicador.nombre}</p>
                {conArea && <p className="text-[11.5px] text-muted">{cat.areas.find((a) => a.id === x.indicador.area_id)?.nombre}</p>}
              </td>
              {periodos.map((p) => {
                const s = x.serie.find((q) => q.anio === p.anio && q.mes === p.mes);
                return (
                  <td key={p.mes} className={cx("px-2 py-2.5 text-right tabular", s?.valor == null ? "text-faint" : "font-semibold text-ink")}>
                    {s?.valor == null ? "—" : fmtCompacto(s.valor, x.resultado.unidad)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
