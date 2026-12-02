"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ListPlus, Plus, Save, X } from "lucide-react";
import { Desplegable } from "@/components/desplegable";
import { btn, btnSm, cx, inputCls, inputSmCls, labelCls, textareaCls } from "@/components/ui";
import { fmtFecha } from "@/lib/format";
import { guardarOpciones } from "./diario-actions";
import type { ItemLinea, ItemsCaptura } from "@/lib/types";

export interface ItemForm {
  opcion: string;
  titulo: string;
  ok: boolean | null;
  numero: string;
  registrado?: string;
  textos: Record<string, string>;
}

export const itemVacio = (): ItemForm => ({ opcion: "", titulo: "", ok: null, numero: "", textos: {} });

export const itemsForm = (l: ItemLinea[]): ItemForm[] =>
  l.length ? l.map((x) => ({ opcion: x.opcion ?? "", titulo: x.titulo, ok: x.ok ?? null, numero: x.numero == null ? "" : String(x.numero), registrado: x.registrado, textos: x.textos ?? {} })) : [itemVacio()];

/** Filas cualitativas: texto u opción de la lista, con Sí/No y cantidad. Cada fila cuenta como uno. */
export function ItemsEditor({
  idBase,
  it,
  valor,
  onChange,
  bloqueado,
}: {
  idBase: string;
  it: ItemsCaptura;
  valor: ItemForm[];
  onChange: (v: ItemForm[]) => void;
  bloqueado: boolean;
}) {
  const ops = it.opciones;
  const set = (k: number, p: Partial<ItemForm>) => onChange(valor.map((x, j) => (j === k ? { ...x, ...p } : x)));

  if (ops && ops.length === 0 && !bloqueado) {
    if (it.lista === "permanente") return null; // primero se definen los productos (EditarLista)
    return (
      <p className="rounded-xl border border-dashed border-line bg-tint px-4 py-3 text-[13.5px] text-ink-2">
        {it.lista === "fija" ? "Este negocio aún no tiene opciones definidas." : "La lista está vacía. Agrégala con «Editar lista»."}
      </p>
    );
  }

  // Precios: todos los productos a la vista; solo se llena el que cambió
  if (it.modo === "precios" && ops) {
    const filas = bloqueado ? valor.filter((x) => x.opcion).map((x) => ({ id: x.opcion, nombre: x.titulo })) : ops;
    return (
      <div>
        <p className={labelCls}>Precio actual</p>
        <ul className="divide-y divide-line-2 rounded-xl border border-line">
          {filas.map((o) => {
            const x = valor.find((v) => v.opcion === o.id);
            return (
              <li key={o.id} className="flex items-center gap-3 px-3.5 py-2">
                <label htmlFor={`${idBase}-p-${o.id}`} className="min-w-0 flex-1 text-[14px] font-medium text-ink">
                  {o.nombre}
                </label>
                <span className={cx("flex h-10 w-[140px] overflow-hidden rounded-xl border-[1.5px] focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15", bloqueado ? "border-line bg-tint" : "border-field-line bg-field")}>
                  <span className="grid min-w-[40px] place-items-center border-r border-line bg-tint px-2 text-[13px] font-semibold text-ink-2">S/</span>
                  <input
                    id={`${idBase}-p-${o.id}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    className="h-full w-full min-w-0 bg-transparent px-3 text-[15px] font-medium tabular text-ink outline-none"
                    value={x?.numero ?? ""}
                    onChange={(e) => {
                      const resto = valor.filter((v) => v.opcion && v.opcion !== o.id);
                      onChange(e.target.value.trim() === "" ? resto : [...resto, { ...itemVacio(), opcion: o.id, titulo: o.nombre, numero: e.target.value }]);
                    }}
                  />
                </span>
              </li>
            );
          })}
        </ul>
        {!bloqueado && <p className="mt-1.5 text-[12.5px] text-muted">Llena solo los que cambiaron.</p>}
      </div>
    );
  }

  return (
    <div>
      <div className="space-y-3">
        {valor.map((x, k) => (
          <div key={k} className={cx("rounded-xl border p-3.5", bloqueado ? "border-line-2 bg-tint/60" : "border-line bg-white")}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[13.5px] font-semibold text-brand">
                {it.label} {k + 1}
                {x.registrado && <span suppressHydrationWarning className="ml-2 font-normal text-muted">{fmtFecha(x.registrado, true)}</span>}
              </p>
              {!bloqueado && valor.length > 1 && (
                <button
                  type="button"
                  onClick={() => onChange(valor.filter((_, j) => j !== k))}
                  aria-label={`Quitar ${it.label.toLowerCase()} ${k + 1}`}
                  className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-line-2 hover:text-bad"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <label htmlFor={`${idBase}-t${k}`} className={labelCls}>
              {it.titulo.label} <span className="text-bad">*</span>
            </label>
            {bloqueado ? (
              <p className="whitespace-pre-line rounded-xl border border-line bg-tint px-3.5 py-2.5 text-[14.5px] text-ink">{x.titulo}</p>
            ) : ops ? (
              <Desplegable
                id={`${idBase}-t${k}`}
                ariaLabel={it.titulo.label}
                value={x.opcion}
                onChange={(v) => set(k, { opcion: v, titulo: ops.find((o) => o.id === v)?.nombre ?? x.titulo })}
                placeholder="Elige de la lista…"
                opciones={[
                  ...ops.map((o) => ({ value: o.id, label: o.nombre })),
                  // Opción retirada de la lista: se mantiene en este registro
                  ...(x.opcion && !ops.some((o) => o.id === x.opcion) ? [{ value: x.opcion, label: x.titulo }] : []),
                ]}
              />
            ) : it.titulo.largo ? (
              <textarea id={`${idBase}-t${k}`} className={textareaCls} maxLength={2000} value={x.titulo} placeholder={it.titulo.ayuda} onChange={(e) => set(k, { titulo: e.target.value })} />
            ) : (
              <input id={`${idBase}-t${k}`} className={inputCls} maxLength={160} value={x.titulo} placeholder={it.titulo.ayuda} onChange={(e) => set(k, { titulo: e.target.value })} />
            )}

            {(it.estado || it.numero) && (
              <div className="mt-3 flex flex-wrap items-end gap-4">
                {it.estado && (
                  <div role="radiogroup" aria-label={it.estado.label}>
                    <p className={labelCls}>
                      {it.estado.label} <span className="text-bad">*</span>
                    </p>
                    <div className="inline-flex overflow-hidden rounded-xl border-[1.5px] border-field-line">
                      {([true, false] as const).map((v) => (
                        <button
                          key={String(v)}
                          type="button"
                          role="radio"
                          aria-checked={x.ok === v}
                          onClick={() => set(k, { ok: v })}
                          className={cx(
                            "h-10 min-w-[64px] px-4 text-[14px] font-semibold transition",
                            x.ok === v ? (v ? "bg-ok text-white" : "bg-bad text-white") : "bg-white text-ink-2 enabled:hover:bg-tint",
                          )}
                        >
                          {v ? "Sí" : "No"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {it.numero && (
                  <div className="w-[150px]">
                    <label htmlFor={`${idBase}-n${k}`} className={labelCls}>
                      {it.numero.label} <span className="text-bad">*</span>
                    </label>
                    {it.numero.unidad === "soles" ? (
                      <div className={cx("flex h-11 overflow-hidden rounded-xl border-[1.5px] focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15", bloqueado ? "border-line bg-tint" : "border-field-line bg-field")}>
                        <span className="grid min-w-[42px] place-items-center border-r border-line bg-tint px-2 text-[13.5px] font-semibold text-ink-2">S/</span>
                        <input id={`${idBase}-n${k}`} type="number" inputMode="decimal" min={0} step="any" className="h-full w-full min-w-0 bg-transparent px-3 text-[15px] font-medium tabular text-ink outline-none" value={x.numero} onChange={(e) => set(k, { numero: e.target.value })} />
                      </div>
                    ) : (
                      <input id={`${idBase}-n${k}`} type="number" inputMode="numeric" min={0} step={1} className={inputCls} value={x.numero} onChange={(e) => set(k, { numero: e.target.value })} />
                    )}
                  </div>
                )}

              </div>
            )}

            {(it.textos ?? []).map((t) => (
              <div key={t.key} className="mt-3">
                <label htmlFor={`${idBase}-${t.key}${k}`} className={labelCls}>
                  {t.label} {t.opcional ? <span className="font-normal text-muted">(opcional)</span> : <span className="text-bad">*</span>}
                </label>
                {bloqueado ? (
                  <p className="whitespace-pre-line rounded-xl border border-line bg-tint px-3.5 py-2.5 text-[14.5px] text-ink">{x.textos[t.key] || "Ninguno"}</p>
                ) : (
                  <textarea id={`${idBase}-${t.key}${k}`} className={textareaCls} maxLength={2000} value={x.textos[t.key] ?? ""} placeholder={t.ayuda} onChange={(e) => set(k, { textos: { ...x.textos, [t.key]: e.target.value } })} />
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
      {!bloqueado && (
        <button type="button" onClick={() => onChange([...valor, itemVacio()])} className={cx(btnSm.secondary, "mt-2")}>
          <Plus className="h-4 w-4" /> Agregar {it.label.toLowerCase()}
        </button>
      )}
    </div>
  );
}

/** El área edita su propia lista (manuales, plan de capacitaciones, certificados y cada cuánto vencen). */
export function EditarLista({ indicadorId, it }: { indicadorId: number; it: ItemsCaptura }) {
  const conMeses = it.modo === "vencimientos";
  // Primera vez (productos): se definen una sola vez y quedan permanentes
  const primera = it.lista === "permanente" && (it.opciones?.length ?? 0) === 0;
  const inicial = () => (it.opciones ?? []).map((o) => ({ id: o.id as string | undefined, nombre: o.nombre, meses: String(o.meses ?? "") }));
  const [abierto, setAbierto] = useState(false);
  const [filas, setFilas] = useState(() => (primera ? Array.from({ length: 10 }, () => ({ id: undefined as string | undefined, nombre: "", meses: "" })) : inicial()));
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  const router = useRouter();

  if (!abierto && !primera) {
    return (
      <button
        type="button"
        onClick={() => {
          const f = inicial();
          setFilas(f.length ? f : [{ id: undefined, nombre: "", meses: "" }]);
          setError(null);
          setAbierto(true);
        }}
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand hover:underline"
      >
        <ListPlus className="h-4 w-4" /> Editar lista ({it.opciones?.length ?? 0})
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-tint p-3.5">
      <p className="mb-2 text-[13.5px] font-semibold text-ink">{primera ? "Define tus productos principales" : `Lista de ${it.titulo.label.toLowerCase()}`}</p>
      {primera && <p className="-mt-1 mb-2.5 text-[12.5px] text-muted">Solo la primera vez. Incluye la unidad, por ejemplo «Arroz (kg)».</p>}
      <div className="space-y-2">
        {filas.map((x, k) => (
          <div key={k} className="flex items-center gap-2">
            <input
              aria-label={`Nombre ${k + 1}`}
              className={inputSmCls}
              maxLength={120}
              value={x.nombre}
              onChange={(e) => setFilas((l) => l.map((y, j) => (j === k ? { ...y, nombre: e.target.value } : y)))}
            />
            {conMeses && (
              <label className="flex shrink-0 items-center gap-1.5 text-[12.5px] text-ink-2">
                cada
                <input
                  aria-label={`Meses ${k + 1}`}
                  type="number"
                  min={1}
                  className={cx(inputSmCls, "w-[64px]")}
                  value={x.meses}
                  onChange={(e) => setFilas((l) => l.map((y, j) => (j === k ? { ...y, meses: e.target.value } : y)))}
                />
                meses
              </label>
            )}
            {!(it.lista === "permanente" && x.id) && <button type="button" onClick={() => setFilas((l) => l.filter((_, j) => j !== k))} aria-label={`Quitar ${x.nombre || k + 1}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-white hover:text-bad">
              <X className="h-4 w-4" />
            </button>}
          </div>
        ))}
      </div>
      {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setFilas((l) => [...l, { id: undefined, nombre: "", meses: "" }])} className={btnSm.secondary}>
          <Plus className="h-4 w-4" /> Agregar
        </button>
        {!primera && (
          <button type="button" onClick={() => setAbierto(false)} className={cx(btnSm.ghost, "ml-auto")}>
            Cancelar
          </button>
        )}
        <button
          type="button"
          disabled={pendiente}
          onClick={() => {
            const n = filas.filter((x) => x.nombre.trim()).length;
            if (n === 0) {
              setError("Escribe al menos uno.");
              return;
            }
            if (primera && !confirm(`Se guardarán ${n} productos. Después no se podrán quitar. ¿Continuar?`)) return;
            start(async () => {
              const r = await guardarOpciones(indicadorId, filas.map((x) => ({ id: x.id, nombre: x.nombre, meses: x.meses.trim() ? Number(x.meses) : null })));
              if (!r.ok) {
                setError(r.error ?? "No se pudo guardar la lista.");
                return;
              }
              setAbierto(false);
              router.refresh();
            });
          }}
          className={cx(btn.primary, "h-9 rounded-lg px-3 text-[13px]", primera && "ml-auto")}
        >
          <Save className="h-4 w-4" /> {pendiente ? "Guardando…" : "Guardar lista"}
        </button>
      </div>
    </div>
  );
}
