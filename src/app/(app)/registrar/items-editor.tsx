"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ListPlus, Paperclip, Plus, Save, X } from "lucide-react";
import { Desplegable } from "@/components/desplegable";
import { EvidenciaEditor } from "@/components/evidencia-editor";
import { esArchivoEvidencia } from "@/lib/evidencia";
import { TablaConteo } from "@/components/tabla-conteo";
import { btn, btnSm, cx, inputCls, inputSmCls, labelCls, textareaCls } from "@/components/ui";
import { fmtFecha } from "@/lib/format";
import { UNIDADES_COMPRA } from "@/lib/diario";
import { descartarEvidencia } from "./actions";
import { guardarOpciones } from "./diario-actions";
import type { ItemLinea, ItemsCaptura } from "@/lib/types";

export interface ItemForm {
  tipo: string;
  evidencias: string[];
  opcion: string;
  titulo: string;
  ok: boolean | null;
  numero: string;
  /** Precios: cantidad comprada (productos de Logística) */
  cantidad: string;
  registrado?: string;
  textos: Record<string, string>;
  /** Conteo por producto: lo escrito en Kardex y Stock actual */
  tabla: Record<string, { nombre: string; kardex: string; stock: string }>;
}

export const itemVacio = (): ItemForm => ({ tipo: "", evidencias: [], opcion: "", titulo: "", ok: null, numero: "", cantidad: "", textos: {}, tabla: {} });

export const itemsForm = (l: ItemLinea[]): ItemForm[] =>
  l.length ? l.map((x) => ({ tipo: x.tipo ?? "", evidencias: x.evidencia ?? [], opcion: x.opcion ?? "", titulo: x.titulo, ok: x.ok ?? null, numero: x.numero == null ? "" : String(x.numero), cantidad: x.cantidad == null ? "" : String(x.cantidad), registrado: x.registrado, textos: x.textos ?? {}, tabla: Object.fromEntries((x.tabla ?? []).map((t) => [t.id, { nombre: t.nombre, kardex: String(t.kardex), stock: String(t.stock) }])) })) : [itemVacio()];

/** Productos del conteo; uno retirado de la lista se conserva en el registro que ya lo tenía. */
const filasConteo = (it: ItemsCaptura, x: ItemForm) => {
  const lista = it.tabla ?? [];
  const retirados = Object.entries(x.tabla).filter(([id]) => !lista.some((p) => p.id === id));
  return [
    ...lista.map((p) => ({ ...p, kardex: x.tabla[p.id]?.kardex ?? "", stock: x.tabla[p.id]?.stock ?? "" })),
    ...retirados.map(([id, t]) => ({ id, ...t })),
  ];
};

/** Nombres ya usados de ese tipo, sin repetir. */
const nombresDe = (l: ItemLinea[], tipo: string) => [...new Map(l.filter((x) => x.tipo === tipo).map((x) => [x.titulo.trim().toLowerCase(), x.titulo.trim()])).values()].sort((a, b) => a.localeCompare(b, "es"));

/** Con más de 2 filas, cada una se pliega en una línea: lo que es, si está conforme y sus evidencias. */
const PLEGAR_DESDE = 3;

function resumenFila(it: ItemsCaptura, x: ItemForm) {
  const partes: string[] = [];
  const tipo = it.tipos?.find((t) => t.key === x.tipo)?.label;
  if (tipo) partes.push(tipo);
  if (it.tabla) {
    const n = Object.values(x.tabla).filter((t) => t.kardex.trim() || t.stock.trim()).length;
    partes.push(n ? `${n} ${n === 1 ? "producto" : "productos"}` : "Sin llenar");
  } else {
    const titulo = (it.opciones?.find((o) => o.id === x.opcion)?.nombre ?? x.titulo).trim();
    if (titulo) partes.push(titulo.replace(/\s+/g, " "));
    else if (!(it.lista === "fija" && it.opciones?.length === 1)) partes.push("Sin llenar");
  }
  if (it.numero && x.numero.trim()) partes.push(it.numero.unidad === "soles" ? `S/ ${x.numero}` : x.numero);
  return partes.join(" · ");
}

/** Filas cualitativas: texto u opción de la lista, con Sí/No y cantidad. Cada fila cuenta como uno. */
export function ItemsEditor({
  idBase,
  areaId,
  it,
  valor,
  usados,
  onChange,
  bloqueado,
  evidenciaObligatoria,
  subiendo,
  onSubiendo,
  error,
  ocupadas = [],
}: {
  idBase: string;
  areaId: number;
  it: ItemsCaptura;
  valor: ItemForm[];
  /** Lo escrito en registros anteriores: se sugiere al escribir */
  usados: ItemLinea[];
  /** Recibe una función: las fotos se suben mientras se sigue escribiendo */
  onChange: (f: (l: ItemForm[]) => ItemForm[]) => void;
  bloqueado: boolean;
  evidenciaObligatoria: boolean;
  subiendo: boolean;
  onSubiendo: (v: boolean) => void;
  /** Error al guardar: si nombra una fila («Registro 7: …»), esa fila se abre */
  error?: string | null;
  /** Opciones ya registradas en otro registro del mes (unicaAlMes): se ven pero no se eligen */
  ocupadas?: string[];
}) {
  const ops = it.opciones;
  const plegar = valor.length >= PLEGAR_DESDE;
  // Filas abiertas (por posición); la que se agrega aparece abierta
  const [abiertas, setAbiertas] = useState<Set<number>>(() => new Set());
  const alternar = (k: number) =>
    setAbiertas((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });
  const fila = error?.match(new RegExp(`^${it.label} (\\d+):`))?.[1];
  const [errorVisto, setErrorVisto] = useState(error);
  if (error !== errorVisto) {
    setErrorVisto(error);
    if (fila) setAbiertas((s) => new Set(s).add(Number(fila) - 1));
  }
  // Lista fija de una sola opción (un solo almacén): no se muestra, no hay nada que elegir
  const unica = it.lista === "fija" && ops?.length === 1;
  // Con lista única al mes (Conteo 1…4) el encabezado es lo elegido, no un número de fila
  const encabezado = (x: ItemForm, k: number) =>
    it.unicaAlMes ? (ops?.find((o) => o.id === x.opcion)?.nombre ?? it.label) : `${it.label} ${k + 1}`;
  const set = (k: number, p: Partial<ItemForm>) => onChange((l) => l.map((x, j) => (j === k ? { ...x, ...p } : x)));

  if (ops && ops.length === 0 && !bloqueado) {
    return (
      <p className="rounded-xl border border-dashed border-line bg-tint px-4 py-3 text-[13.5px] text-ink-2">
        {it.lista === "fija" ? "Este negocio aún no tiene opciones definidas." : "La lista está vacía. Agrégala con «Editar lista»."}
      </p>
    );
  }

  return (
    <div>
      <div className="space-y-3">
        {valor.map((x, k) => {
          const cerrada = plegar && !abiertas.has(k);
          return (
          <div key={k} className={cx("rounded-xl border", cerrada ? "px-1.5 py-1" : "p-3.5", bloqueado ? "border-line-2 bg-tint/60" : "border-line bg-white")}>
            <div className={cx("flex items-center justify-between gap-2", !cerrada && "mb-2")}>
              {plegar ? (
                <button
                  type="button"
                  onClick={() => alternar(k)}
                  aria-expanded={!cerrada}
                  title={cerrada ? "Ver todo" : "Ocultar"}
                  className={cx("flex min-w-0 flex-1 items-center gap-2 rounded-lg text-left text-[13.5px]", cerrada && "px-2 py-1.5 hover:bg-tint")}
                >
                  <ChevronDown className={cx("h-4 w-4 shrink-0 text-muted transition-transform", cerrada && "-rotate-90")} />
                  <span className="shrink-0 font-semibold text-brand">{encabezado(x, k)}</span>
                  {cerrada ? (
                    <>
                      <span className="min-w-0 flex-1 truncate text-ink">{resumenFila(it, x)}</span>
                      {it.estado && x.ok !== null && <span className={cx("shrink-0 font-semibold", x.ok ? "text-ok" : "text-bad")}>{x.ok ? "Sí" : "No"}</span>}
                      {x.evidencias.length > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 text-[12px] text-muted">
                          <Paperclip className="h-3.5 w-3.5" /> {x.evidencias.length}
                        </span>
                      )}
                    </>
                  ) : (
                    x.registrado && <span suppressHydrationWarning className="font-normal text-muted">{fmtFecha(x.registrado, true)}</span>
                  )}
                </button>
              ) : (
                <p className="text-[13.5px] font-semibold text-brand">
                  {encabezado(x, k)}
                  {x.registrado && <span suppressHydrationWarning className="ml-2 font-normal text-muted">{fmtFecha(x.registrado, true)}</span>}
                </p>
              )}
              {!bloqueado && valor.length > 1 && (
                <button
                  type="button"
                  disabled={subiendo}
                  onClick={() => {
                    onChange((l) => l.filter((_, j) => j !== k));
                    // Las filas abiertas después de la quitada suben un lugar
                    setAbiertas((s) => new Set([...s].filter((j) => j !== k).map((j) => (j > k ? j - 1 : j))));
                    // Sus fotos se borran del almacenamiento (si ningún registro guardado las usa)
                    for (const ev of x.evidencias) if (esArchivoEvidencia(ev)) void descartarEvidencia(ev).catch(() => undefined);
                  }}
                  aria-label={`Quitar ${it.label.toLowerCase()} ${k + 1}`}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-line-2 hover:text-bad"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            {!cerrada && (<>
            {it.tipos && (
              <div role="radiogroup" aria-label={`Tipo de ${it.label.toLowerCase()} ${k + 1}`} className={cx("grid grid-cols-2 gap-2", (x.tipo || bloqueado) && "mb-3")}>
                {it.tipos.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    role="radio"
                    aria-checked={x.tipo === t.key}
                    onClick={() => x.tipo !== t.key && set(k, { tipo: t.key })}
                    className={cx("h-11 rounded-xl border-[1.5px] text-[15px] font-bold transition", x.tipo === t.key ? "border-brand bg-brand text-white" : "border-field-line bg-white text-ink-2 enabled:hover:border-brand enabled:hover:text-brand")}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
            {(!it.tipos || x.tipo) && (<>
            {!it.tabla && !unica && (
              <label htmlFor={`${idBase}-t${k}`} className={labelCls}>
                {it.titulo.label} <span className="text-bad">*</span>
              </label>
            )}
            {it.tabla ? (
              <TablaConteo
                titulo={it.titulo.label}
                filas={filasConteo(it, x)}
                onChange={
                  bloqueado
                    ? undefined
                    : (id, campo, v) =>
                        onChange((l) =>
                          l.map((y, j) =>
                            j === k ? { ...y, tabla: { ...y.tabla, [id]: { ...(y.tabla[id] ?? { nombre: it.tabla!.find((p) => p.id === id)?.nombre ?? "", kardex: "", stock: "" }), [campo]: v } } } : y,
                          ),
                        )
                }
              />
            ) : unica ? null : bloqueado ? (
              <p className="whitespace-pre-line rounded-xl border border-line bg-tint px-3.5 py-2.5 text-[14.5px] text-ink">{x.titulo}</p>
            ) : ops ? (
              <Desplegable
                id={`${idBase}-t${k}`}
                ariaLabel={it.titulo.label}
                value={x.opcion}
                onChange={(v) => set(k, { opcion: v, titulo: ops.find((o) => o.id === v)?.nombre ?? x.titulo })}
                placeholder="Elige de la lista…"
                opciones={[
                  ...ops.map((o) => {
                    const usada = it.unicaAlMes && o.id !== x.opcion && (ocupadas.includes(o.id) || valor.some((y, j) => j !== k && y.opcion === o.id));
                    return { value: o.id, label: o.nombre, deshabilitada: usada, nota: usada ? "Ya registrado" : undefined };
                  }),
                  // Opción retirada de la lista: se mantiene en este registro
                  ...(x.opcion && !ops.some((o) => o.id === x.opcion) ? [{ value: x.opcion, label: x.titulo }] : []),
                ]}
              />
            ) : it.titulo.largo ? (
              <textarea id={`${idBase}-t${k}`} className={textareaCls} maxLength={2000} value={x.titulo} placeholder={it.titulo.ayuda} onChange={(e) => set(k, { titulo: e.target.value })} />
            ) : (
              <>
                <input id={`${idBase}-t${k}`} list={it.tipos ? `${idBase}-s${k}` : undefined} autoComplete={it.tipos ? "off" : undefined} className={inputCls} maxLength={160} value={x.titulo} placeholder={it.titulo.ayuda} onChange={(e) => set(k, { titulo: e.target.value })} />
                {it.tipos && (
                  <datalist id={`${idBase}-s${k}`}>
                    {nombresDe(usados, x.tipo).map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                )}
              </>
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
            {it.evidencia && (
              <div className="mt-3">
                <EvidenciaEditor
                  id={`${idBase}-ev${k}`}
                  areaId={areaId}
                  valor={x.evidencias}
                  onChange={(fn) => onChange((l) => l.map((y, j) => (j === k ? { ...y, evidencias: fn(y.evidencias) } : y)))}
                  obligatoria={evidenciaObligatoria}
                  archivo={it.archivo}
                  disabled={bloqueado}
                  onSubiendo={onSubiendo}
                />
              </div>
            )}
            </>)}
            </>)}
          </div>
          );
        })}
      </div>
      {!bloqueado && (
        <button
          type="button"
          onClick={() => {
            setAbiertas((s) => new Set(s).add(valor.length));
            onChange((l) => [...l, itemVacio()]);
          }} className={cx(btnSm.secondary, "mt-2")}>
          <Plus className="h-4 w-4" /> Agregar {it.label.toLowerCase()}
        </button>
      )}
    </div>
  );
}

/** El área edita su propia lista (manuales, plan de capacitaciones, certificados y cada cuánto vencen). */
export function EditarLista({ indicadorId, it }: { indicadorId: number; it: ItemsCaptura }) {
  const conMeses = it.modo === "vencimientos";
  // Productos: si los compra Logística se anota también la cantidad
  const conLogistica = it.modo === "precios";
  // Primera vez (productos): se definen juntos
  const primera = it.lista === "permanente" && (it.opciones?.length ?? 0) === 0;
  const inicial = () => (it.opciones ?? []).map((o) => ({ id: o.id as string | undefined, nombre: o.nombre, meses: String(o.meses ?? ""), logistica: Boolean(o.logistica), unidad: o.unidad ?? "" }));
  const [abierto, setAbierto] = useState(false);
  // Lo que había en la lista al abrirla
  const [vistas, setVistas] = useState(() => inicial().map((x) => x.id!));
  const [filas, setFilas] = useState(() => (primera ? Array.from({ length: 10 }, () => ({ id: undefined as string | undefined, nombre: "", meses: "", logistica: true, unidad: "" })) : inicial()));
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  const router = useRouter();

  if (!abierto && !primera) {
    return (
      <button
        type="button"
        onClick={() => {
          const f = inicial();
          setVistas(f.map((x) => x.id!));
          setFilas(f.length ? f : [{ id: undefined, nombre: "", meses: "", logistica: true, unidad: "" }]);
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
      {conLogistica && <p className="-mt-1 mb-2.5 text-[12.5px] text-muted">«Incluye logística»: elige la unidad en que se compra (saco, litro, caja…); se anota cantidad y precio por esa unidad, y sale el total. Sin marcar, otra área entrega el precio consolidado y solo se anota el precio.</p>}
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
            {conLogistica && (
              <label className="flex shrink-0 items-center gap-1.5 text-[12.5px] text-ink-2" title="Márcalo si lo compra Logística: se anota la cantidad y sale el total. Sin marcar, otra área entrega el precio ya consolidado.">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#2e5e4e]"
                  checked={x.logistica}
                  onChange={(e) => setFilas((l) => l.map((y, j) => (j === k ? { ...y, logistica: e.target.checked } : y)))}
                />
                Incluye logística
              </label>
            )}
            {conLogistica && x.logistica && (
              <div className="w-[118px] shrink-0">
                <Desplegable
                  ariaLabel={`Unidad de compra de ${x.nombre || k + 1}`}
                  value={x.unidad}
                  onChange={(v) => setFilas((l) => l.map((y, j) => (j === k ? { ...y, unidad: v } : y)))}
                  placeholder="Unidad…"
                  variante="campoSm"
                  anchoMin={140}
                  opciones={Object.entries(UNIDADES_COMPRA).map(([v, [sing]]) => ({ value: v, label: sing }))}
                />
              </div>
            )}
            <button type="button" onClick={() => setFilas((l) => l.filter((_, j) => j !== k))} aria-label={`Quitar ${x.nombre || k + 1}`} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-white hover:text-bad">
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      {error && <p className="mt-2 text-[13px] text-bad">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => setFilas((l) => [...l, { id: undefined, nombre: "", meses: "", logistica: true, unidad: "" }])} className={btnSm.secondary}>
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
            const quitados = it.lista === "permanente" ? (it.opciones ?? []).filter((o) => vistas.includes(o.id) && !filas.some((x) => x.id === o.id && x.nombre.trim())).map((o) => o.nombre) : [];
            if (quitados.length && !confirm(`Se eliminará: ${quitados.join(", ")}. ¿Continuar?`)) return;
            start(async () => {
              const r = await guardarOpciones(indicadorId, filas.map((x) => ({ id: x.id, nombre: x.nombre, meses: x.meses.trim() ? Number(x.meses) : null, logistica: conLogistica && x.logistica, unidad: x.unidad || null })), vistas);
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
