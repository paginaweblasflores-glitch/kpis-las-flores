import { itemsDe, nombreUnidad, plural, totalLinea } from "./diario";
import { fmtNumero } from "./format";
import type { Indicador, Movimiento } from "./types";

/** Texto corto de un registro para la lista. */
export function resumenRegistro(ind: Indicador, m: Pick<Movimiento, "tipo" | "valores" | "lineas" | "detalle">) {
  const cap = ind.captura!;
  const pres = cap.presupuesto;
  if (m.tipo === "presupuesto" && pres) return `${pres.label}: ${fmtNumero(m.valores[pres.key], "soles")}`;
  const partes: string[] = [];
  if (m.detalle) partes.push(m.detalle);
  const items = itemsDe(ind, m);
  if (items.length) partes.push(items.map((x) => `${x.tipo ? `${cap.items?.tipos?.find((t) => t.key === x.tipo)?.label ?? x.tipo}: ` : ""}${x.titulo}${x.ok === undefined ? "" : x.ok ? " ✓" : " ✗"}${x.numero == null ? "" : ind.captura?.items?.numero?.unidad === "soles" ? ` ${fmtNumero(x.numero, "soles")}${x.cantidad == null ? "" : ` × ${fmtNumero(x.cantidad)}${(() => { const u = nombreUnidad(ind.captura?.items?.opciones?.find((o) => o.id === x.opcion)?.unidad, x.cantidad); return u ? ` ${u}` : ""; })()} = ${fmtNumero(Math.round(x.numero * x.cantidad * 100) / 100, "soles")}`}` : ` (${x.numero})`}`).join(", "));
  if (cap.lineas) {
    const l = m.lineas ?? [];
    const total = fmtNumero(m.valores[cap.lineas.key] ?? l.reduce<number>((s, x) => s + totalLinea(x), 0), cap.lineas.unidad);
    const titulos = l.flatMap((x) => (typeof x === "number" || !x.titulo ? [] : [x.titulo]));
    if (titulos.length) partes.push(`${titulos.join(", ")} · ${total}`);
    else partes.push(l.length > 1 ? `${l.length} ${plural(cap.lineas.label).toLowerCase()} · ${total}` : total);
  }
  for (const c of cap.campos ?? []) {
    const v = m.valores[c.key];
    if (v == null) continue;
    partes.push(`${c.label.replace(/ \(.*\)$/, "").replace(/ del día| de la semana| en el CRM/, "")}: ${fmtNumero(v, c.unidad)}`);
  }
  return partes.join(" · ");
}
