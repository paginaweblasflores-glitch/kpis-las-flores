import { cx } from "@/components/ui";
import { difConteo } from "@/lib/diario";

export interface FilaConteo {
  id: string;
  nombre: string;
  kardex: string;
  stock: string;
}

const num = (t: string) => (t.trim() === "" ? null : Number(t.trim().replace(",", ".")));

/** Conteo de productos: se escriben Kardex y Stock actual; la diferencia sale sola. Sin onChange, solo se lee. */
export function TablaConteo({ titulo, filas, onChange }: { titulo: string; filas: FilaConteo[]; onChange?: (id: string, campo: "kardex" | "stock", v: string) => void }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <table className="w-full table-fixed text-[13.5px]">
        <thead>
          <tr className="bg-tint text-[12px] text-ink-2">
            <th className="w-[32%] px-2 py-2 sm:px-3 text-left font-semibold">{titulo}</th>
            <th className="px-1.5 py-2 text-center font-semibold">Kardex</th>
            <th className="px-1.5 py-2 text-center font-semibold">Stock actual</th>
            <th className="px-0.5 py-2 text-center text-[11px] font-semibold sm:text-[12px]">Diferencia</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((x) => {
            const k = num(x.kardex);
            const s = num(x.stock);
            const dif = k === null || s === null || Number.isNaN(k + s) ? null : difConteo(k, s);
            return (
              <tr key={x.id} className="border-t border-line-2">
                <th scope="row" className="break-words px-2 py-1.5 text-left text-[12px] font-medium text-ink sm:px-3 sm:text-[13.5px]">
                  {x.nombre}
                </th>
                {(["kardex", "stock"] as const).map((campo) => (
                  <td key={campo} className="px-1 py-1.5 text-center tabular text-ink sm:px-1.5">
                    {onChange ? (
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step="any"
                        aria-label={`${campo === "kardex" ? "Kardex" : "Stock actual"} de ${x.nombre}`}
                        className="h-9 w-full min-w-0 rounded-lg border border-field-line bg-field px-0.5 text-center text-[12px] font-medium tabular text-ink outline-none sm:text-[13.5px] [appearance:textfield] focus:border-brand focus:ring-2 focus:ring-brand/15 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        value={x[campo]}
                        onChange={(e) => onChange(x.id, campo, e.target.value)}
                      />
                    ) : (
                      x[campo] || "—"
                    )}
                  </td>
                ))}
                <td className={cx("px-1.5 py-1.5 text-center font-semibold tabular", dif ? "bg-bad-50 text-bad" : "text-ink-2")}>{dif === null ? "—" : dif}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
