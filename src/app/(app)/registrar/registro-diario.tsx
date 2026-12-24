"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarRange, Check, ChevronDown, Lock, Paperclip, Pencil, Plus, Save, Trash2, Wallet, X } from "lucide-react";
import { agregar, finDeMes, itemsDe, nombreUnidad, partesFecha, plural, principalDe, semanaDe, textoSemana, totalLinea, usaHistorial } from "@/lib/diario";
import { esArchivoEvidencia, esEvidenciaValida, esImagenEvidencia, partirEvidencias } from "@/lib/evidencia";
import { fmtNumero } from "@/lib/format";
import { btn, btnSm, cx, inputCls, labelCls } from "@/components/ui";
import { EvidenciaEditor } from "@/components/evidencia-editor";
import { useVisorEvidencias } from "@/components/visor-imagenes";
import { abrirArchivo } from "@/components/carga-evidencias";
import { iniciarCarga } from "@/components/barra-carga";
import { CronogramaVencimientos, PlanAnual } from "@/components/cronograma";
import { eliminarMovimiento, guardarMovimiento, guardarPrecio } from "./diario-actions";
import { EditarLista, ItemsEditor, itemVacio, itemsForm, type ItemForm } from "./items-editor";
import { PreciosEditor } from "./precios-editor";
import type { Captura, Indicador, LineaDetalle, Movimiento, UnidadCampo } from "@/lib/types";

const aNumero = (s: string): number | null => {
  const t = s.trim().replace(",", ".");
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};

const fechaCorta = (f: string) => {
  const [y, m, d] = f.split("-").map(Number);
  return new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
};

const cronologico = (a: Movimiento, b: Movimiento) => (a.fecha === b.fecha ? a.creado_en.localeCompare(b.creado_en) : a.fecha.localeCompare(b.fecha));

/**
 * Registro diario: cada indicador se guarda por separado para la fecha elegida arriba.
 * Si el día ya tiene datos se muestran bloqueados; se cambian con «Editar».
 */
export function RegistroDiario(props: {
  empresaId: number;
  areaId: number;
  indicadores: Indicador[];
  movimientos: Movimiento[];
  fecha: string;
  mesLabel: string;
  /** Una sola columna: hay otro contenido al lado (Sistemas) */
  unaColumna?: boolean;
}) {
  const [movs, setMovs] = useState(props.movimientos);
  return (
    <div className={cx("grid grid-cols-1 gap-5", !props.unaColumna && "xl:grid-cols-2")}>
      {props.indicadores.map((ind) => {
        const delInd = movs.filter((m) => m.indicador_id === ind.id);
        // Indicadores semanales (LlamaFood): un registro por semana, de lunes a domingo
        const sem = ind.captura?.frecuencia === "semanal" ? semanaDe(props.fecha) : null;
        const delDia = delInd
          .filter(
            (m) =>
              m.tipo === "registro" &&
              (ind.captura?.frecuencia === "rango"
                ? m.fecha <= props.fecha && (m.fecha_hasta ?? m.fecha) >= props.fecha
                : sem
                  ? m.fecha >= sem.lunes && m.fecha <= sem.domingo
                  : m.fecha === props.fecha),
          )
          .sort(cronologico)
          .at(-1);
        return (
          <TarjetaIndicador
            // Al guardar por primera vez el día, la tarjeta se vuelve a armar ya bloqueada
            // (los precios no se bloquean: cada producto se guarda por separado)
            key={ind.captura?.items?.modo === "precios" ? `${ind.id}` : `${ind.id}-${delDia?.id ?? "nuevo"}`}
            ind={ind}
            empresaId={props.empresaId}
            areaId={props.areaId}
            fecha={props.fecha}
            mesLabel={props.mesLabel}
            movs={delInd}
            existente={delDia ?? null}
            onGuardado={(m) => setMovs((l) => [m, ...l.filter((x) => x.id !== m.id)])}
            onBorrado={(id) => setMovs((l) => l.filter((x) => x.id !== id))}
          />
        );
      })}
    </div>
  );
}

interface Pub {
  titulo: string;
  montos: Record<string, string>;
  /** Días de publicidad por red (opcional) */
  dias: Record<string, string>;
}

interface Form {
  lineas: string[];
  /** Publicidades: título y monto por red */
  pubs: Pub[];
  valores: Record<string, string>;
  detalle: string;
  evidencias: string[];
  /** Filas cualitativas (inspecciones, hallazgos, capacitaciones...) */
  items: ItemForm[];
  /** Periodo elegido (LlamaFood) */
  desde: string;
  hasta: string;
}

const esDetallada = (cap: Captura) => Boolean(cap.lineas?.redes?.length || cap.lineas?.titulo);
const porRed = (cap: Captura, de: Record<string, number> = {}) => Object.fromEntries((cap.lineas?.redes ?? []).map((r) => [r.key, de[r.key] == null ? "" : String(de[r.key])]));
const pubVacia = (cap: Captura): Pub => ({ titulo: "", montos: porRed(cap), dias: porRed(cap) });

function formDe(ind: Indicador, areaId: number, m: Movimiento | null, fecha: string): Form {
  const cap = ind.captura!;
  const detallada = esDetallada(cap);
  const evidencias = m ? partirEvidencias(m.evidencia).filter((x) => esEvidenciaValida(x, areaId)) : [];
  let items = cap.items ? itemsForm(m ? itemsDe(ind, m) : []) : [];
  // Guardado antes de la evidencia por fila: la del registro pasa a la primera
  if (cap.items?.evidencia && evidencias.length && !items.some((x) => x.evidencias.length)) items = items.map((x, i) => (i ? x : { ...x, evidencias }));
  const guardadas = (m?.lineas ?? []).filter((x): x is LineaDetalle => typeof x !== "number");
  const sueltas = (m?.lineas ?? []).filter((x): x is number => typeof x === "number");
  return {
    lineas: detallada || !cap.lineas ? [] : sueltas.length ? sueltas.map(String) : [""],
    pubs: !detallada
      ? []
      : guardadas.length
        ? guardadas.map((x) => ({
            titulo: x.titulo,
            montos: porRed(cap, x.montos),
            dias: porRed(cap, x.dias),
          }))
        : [pubVacia(cap)],
    valores: Object.fromEntries((cap.campos ?? []).map((c) => [c.key, m?.valores[c.key] == null ? "" : String(m.valores[c.key])])),
    detalle: m?.detalle ?? "",
    evidencias,
    items,
    desde: m?.fecha ?? fecha,
    hasta: m?.fecha_hasta ?? m?.fecha ?? fecha,
  };
}

const tablaDe = (x: ItemForm) =>
  Object.entries(x.tabla)
    .map(([id, t]) => ({ id, kardex: aNumero(t.kardex), stock: aNumero(t.stock) }))
    .filter((t) => t.kardex !== null || t.stock !== null);
const huellaTabla = (x: ItemForm) =>
  tablaDe(x)
    .map((t) => `${t.id}:${t.kardex}:${t.stock}`)
    .sort()
    .join("|");

/** Forma comparable: ignora espacios y filas vacías para saber si de verdad cambió algo. */
const huella = (f: Form, cap: Captura) =>
  JSON.stringify({
    l: f.lineas.map(aNumero).filter((x) => x !== null),
    p: f.pubs
      .map((p) => ({ t: p.titulo.trim(), m: Object.entries(p.montos).map(([k, v]) => [k, aNumero(v)]), n: Object.entries(p.dias).map(([k, v]) => [k, aNumero(v)]) }))
      .filter((p) => p.t || [...p.m, ...p.n].some(([, v]) => v !== null)),
    v: Object.entries(f.valores).map(([k, v]) => [k, aNumero(v)]),
    d: f.detalle.trim(),
    e: f.evidencias.map((x) => x.trim()).filter(Boolean),
    i: f.items
      .map((x) => [x.opcion || x.tipo, x.titulo.trim(), x.ok, aNumero(x.numero), aNumero(x.cantidad), x.evidencias.map((y) => y.trim()).filter(Boolean).join("|") || null, Object.entries(x.textos).map(([k, v]) => [k, v.trim()]).filter((t) => t[1]).sort().join("|"), huellaTabla(x)])
      .filter((x) => x[0] || x[1] || x[2] !== null || x[3] !== null || x[4] !== null || x[5] || x[6] || x[7])
      .sort((a, b) => (cap.items?.modo === "precios" ? String(a[0]).localeCompare(String(b[0])) : 0)),
    r: [f.desde, f.hasta],
  });

function TarjetaIndicador({
  ind,
  empresaId,
  areaId,
  fecha,
  mesLabel,
  movs,
  existente,
  onGuardado,
  onBorrado,
}: {
  ind: Indicador;
  empresaId: number;
  areaId: number;
  fecha: string;
  mesLabel: string;
  movs: Movimiento[];
  existente: Movimiento | null;
  onGuardado: (m: Movimiento) => void;
  onBorrado: (id: string) => void;
}) {
  const cap = ind.captura!;
  const router = useRouter();
  const pathname = usePathname();
  const inicial = useMemo(() => formDe(ind, areaId, existente, fecha), [ind, areaId, existente, fecha]);
  const [f, setF] = useState<Form>(inicial);
  const [editando, setEditando] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [verTodos, setVerTodos] = useState(false);
  const [pendiente, start] = useTransition();
  const visorReg = useVisorEvidencias();
  // Clip de un registro guardado: las fotos se ven encima; si no hay fotos, se abre el archivo o enlace
  const verEvidenciaDe = (m: Movimiento) => {
    const l = partirEvidencias(m.evidencia);
    const foto = l.find((x) => esArchivoEvidencia(x) && esImagenEvidencia(x));
    if (foto) return void visorReg.abrir(l, foto);
    const otro = l[0];
    if (!otro) return;
    if (esArchivoEvidencia(otro)) void abrirArchivo(otro);
    else if (/^https:\/\//i.test(otro)) window.open(otro, "_blank", "noopener");
  };

  const precios = cap.items?.modo === "precios";
  const bloqueado = Boolean(existente) && !editando && !precios;
  const semanal = cap.frecuencia === "semanal";
  const porRango = cap.frecuencia === "rango";
  // Fecha máxima para el periodo: hoy (en Perú)
  const hoyMax = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(new Date());
  const cambio = huella(f, cap) !== huella(inicial, cap);
  // Totales y lista: solo el mes de la fecha elegida (la semana puede traer días de otro mes)
  const delMes = useMemo(() => movs.filter((m) => m.fecha.slice(0, 7) === fecha.slice(0, 7)), [movs, fecha]);
  const registros = delMes.filter((m) => m.tipo === "registro").sort((a, b) => cronologico(b, a));
  const mes = useMemo(() => {
    const p = partesFecha(fecha);
    const cierre = finDeMes(p.anio, p.mes);
    return agregar(ind, usaHistorial(ind) ? movs : delMes, { desde: `${cierre.slice(0, 7)}-01`, hasta: cierre < hoyMax ? cierre : hoyMax });
  }, [ind, movs, delMes, fecha, hoyMax]);
  const totalMes = principalDe(ind, mes);
  const detallada = esDetallada(cap);
  const totalLineas = detallada
    ? f.pubs.reduce((s, p) => s + Object.values(p.montos).reduce((a, v) => a + (aNumero(v) ?? 0), 0), 0)
    : f.lineas.map(aNumero).reduce<number>((a, b) => a + (b ?? 0), 0);

  const cambiar = (p: Partial<Form>) => {
    setMsg(null);
    setF((x) => ({ ...x, ...p }));
  };

  const guardar = () => {
    setMsg(null);
    start(async () => {
      const r = await guardarMovimiento({
        id: existente?.id,
        indicadorId: ind.id,
        empresaId,
        fecha: porRango ? f.desde : (existente?.fecha ?? fecha),
        fechaHasta: porRango ? f.hasta : undefined,
        tipo: "registro",
        lineas: detallada
          ? f.pubs.map((p) => ({ titulo: p.titulo, montos: Object.fromEntries(Object.entries(p.montos).map(([k, v]) => [k, aNumero(v)])), dias: Object.fromEntries(Object.entries(p.dias).map(([k, v]) => [k, aNumero(v)])) }))
          : f.lineas.map(aNumero).filter((x): x is number => x !== null),
        items: cap.items ? f.items.map((x) => ({ tipo: x.tipo || undefined, evidencia: x.evidencias, opcion: x.opcion || undefined, titulo: x.titulo, ok: x.ok, numero: aNumero(x.numero), cantidad: aNumero(x.cantidad), registrado: x.registrado, textos: x.textos, tabla: cap.items?.tabla ? tablaDe(x) : undefined })) : undefined,
        valores: Object.fromEntries(Object.entries(f.valores).map(([k, v]) => [k, aNumero(v)])),
        detalle: f.detalle,
        evidencia: f.evidencias.map((x) => x.trim()).filter(Boolean),
      });
      if (!r.ok) {
        setMsg({ ok: false, t: r.error });
        return;
      }
      onGuardado(r.movimiento);
      // Se muestra lo que quedó guardado (incluye la fecha y hora que puso el servidor)
      setF(formDe(ind, areaId, r.movimiento, fecha));
      setEditando(false);
      setMsg({ ok: true, t: r.mensaje });
    });
  };

  const numeroDe = (l: ItemForm[], id: string) => l.find((x) => x.opcion === id)?.numero ?? "";
  const cantidadDe = (l: ItemForm[], id: string) => l.find((x) => x.opcion === id)?.cantidad ?? "";
  // Precio y, en productos de Logística, cantidad; la fila se quita si queda vacía
  const ponerPrecio = (id: string, titulo: string, cambio: { numero?: string; cantidad?: string }) => {
    setMsg(null);
    setF((x) => {
      const resto = x.items.filter((i) => i.opcion && i.opcion !== id);
      const numero = cambio.numero ?? numeroDe(x.items, id);
      const cantidad = cambio.cantidad ?? cantidadDe(x.items, id);
      return { ...x, items: numero.trim() === "" && cantidad.trim() === "" ? resto : [...resto, { ...itemVacio(), opcion: id, titulo, numero, cantidad }] };
    });
  };
  const guardarProducto = async (id: string) => {
    const r = await guardarPrecio({ indicadorId: ind.id, empresaId, fecha, opcion: id, precio: aNumero(numeroDe(f.items, id)), cantidad: aNumero(cantidadDe(f.items, id)), evidencia: f.evidencias.map((x) => x.trim()).filter(Boolean) });
    if (!r.ok) return r.error;
    onGuardado(r.movimiento);
    const s = formDe(ind, areaId, r.movimiento, fecha);
    // Lo que se está escribiendo en otros productos se conserva
    setF((x) => {
      const pend = x.items.filter((i) => i.opcion && i.opcion !== id && (i.numero !== numeroDe(inicial.items, i.opcion) || i.cantidad !== cantidadDe(inicial.items, i.opcion)));
      return { ...s, items: [...s.items.filter((i) => !pend.some((q) => q.opcion === i.opcion)), ...pend] };
    });
    return null;
  };

  const borrar = (m: Movimiento) => {
    if (!confirm(`¿Borrar el registro del ${fechaCorta(m.fecha)}?`)) return;
    start(async () => {
      const r = await eliminarMovimiento(m.id);
      if (!r.ok) {
        setMsg({ ok: false, t: r.error ?? "No se pudo borrar." });
        return;
      }
      onBorrado(m.id);
      if (precios && m.id === existente?.id) setF(formDe(ind, areaId, null, fecha)); // la tarjeta no se vuelve a armar
    });
  };

  const irA = (fechaDestino: string) => {
    if (fechaDestino === fecha) return;
    iniciarCarga();
    router.push(`${pathname}?fecha=${fechaDestino}`);
  };

  const visibles = verTodos ? registros : registros.slice(0, 5);

  return (
    <section id={`ind-${ind.id}`} className="flex scroll-mt-6 flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-card">
      <header className="flex items-start gap-3 border-b border-cabecera-linea bg-cabecera px-5 py-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-[16px] font-bold text-ink">{ind.nombre}</h3>
          <p className="mt-0.5 text-[13px] text-ink-2">{ind.dato}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[12px] font-semibold text-muted">{mesLabel}</p>
          <p className="text-[22px] leading-tight font-bold tracking-[-0.02em] tabular text-brand-700">{totalMes === null ? "—" : fmtNumero(totalMes, ind.unidad)}</p>
          {ind.calculo === "ratio" && mes && <p className="text-[12px] text-muted">{detalleRatio(ind, mes)}</p>}
        </div>
      </header>

      {cap.presupuesto && <Presupuesto ind={ind} empresaId={empresaId} fecha={fecha} movs={delMes} onGuardado={onGuardado} />}

      <form
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!bloqueado && cambio) guardar();
        }}
      >
        {existente && !precios && (
          <p className={cx("flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium", editando ? "bg-gold-50 text-ink" : "bg-ok-50 text-ok")}>
            {editando ? <Pencil className="h-4 w-4 text-ink-2" /> : <Check className="h-4 w-4" />}
            {porRango
              ? `${editando ? "Editando" : "Registrado"}: del ${fechaCorta(existente.fecha)} al ${fechaCorta(existente.fecha_hasta ?? existente.fecha)}`
              : semanal
              ? `${editando ? "Editando" : "Registrado"}: semana ${textoSemana(existente.fecha)}`
              : editando
                ? `Editando el registro del ${fechaCorta(fecha)}`
                : `Registrado el ${fechaCorta(fecha)}`}
          </p>
        )}

        <fieldset disabled={bloqueado} className="space-y-4">
          {/* Periodo elegido por el área (LlamaFood): desde qué día hasta qué día */}
          {porRango && (
            <div>
              <p className={labelCls}>
                Periodo <span className="text-bad">*</span>
              </p>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    ["desde", "Desde"],
                    ["hasta", "Hasta"],
                  ] as const
                ).map(([k, etiqueta]) => (
                  <label key={k} className="block">
                    <span className="mb-1 block text-[13px] font-medium text-ink-2">{etiqueta}</span>
                    <input
                      type="date"
                      value={f[k]}
                      max={k === "desde" ? f.hasta || hoyMax : hoyMax}
                      min={k === "hasta" ? f.desde : undefined}
                      onChange={(e) => cambiar({ [k]: e.target.value } as Partial<Form>)}
                      className={cx(inputCls, "h-11 text-[14px]", bloqueado && "border-line bg-tint")}
                    />
                  </label>
                ))}
              </div>
              {f.desde && f.hasta && f.hasta >= f.desde && (
                <p className="mt-1.5 text-[13px] text-muted">
                  {(() => {
                    const n = Math.round((Date.parse(f.hasta) - Date.parse(f.desde)) / 864e5) + 1;
                    return `${n} ${n === 1 ? "día" : "días"} · del ${fechaCorta(f.desde)} al ${fechaCorta(f.hasta)}`;
                  })()}
                </p>
              )}
            </div>
          )}
          {/* Publicidades: título y monto por red */}
          {cap.lineas && detallada && (
            <div>
              <div className="space-y-3">
                {f.pubs.map((p, k) => {
                  const setPub = (q: Partial<Pub>) => cambiar({ pubs: f.pubs.map((x, j) => (j === k ? { ...x, ...q } : x)) });
                  const subtotal = Object.values(p.montos).reduce((a, v) => a + (aNumero(v) ?? 0), 0);
                  return (
                    <div key={k} className={cx("rounded-xl border p-3.5", bloqueado ? "border-line-2 bg-tint/60" : "border-line bg-white")}>
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <p className="text-[14px] font-semibold text-brand">
                          {cap.lineas!.label} {k + 1}
                        </p>
                        <span className="flex items-center gap-2">
                          {subtotal > 0 && <span className="text-[13px] font-semibold tabular text-ink">{fmtNumero(subtotal, "soles")}</span>}
                          {!bloqueado && f.pubs.length > 1 && (
                            <button
                              type="button"
                              onClick={() => cambiar({ pubs: f.pubs.filter((_, j) => j !== k) })}
                              aria-label={`Quitar ${cap.lineas!.label.toLowerCase()} ${k + 1}`}
                              className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-line-2 hover:text-bad"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          )}
                        </span>
                      </div>
                      {cap.lineas!.titulo && (
                        <div className="mb-3">
                          <label htmlFor={`${ind.id}-p${k}-titulo`} className={labelCls}>
                            {cap.lineas!.titulo.label} <span className="text-bad">*</span>
                          </label>
                          <input
                            id={`${ind.id}-p${k}-titulo`}
                            className={inputCls}
                            value={p.titulo}
                            maxLength={120}
                            placeholder={cap.lineas!.titulo.ayuda}
                            onChange={(e) => setPub({ titulo: e.target.value })}
                          />
                        </div>
                      )}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        {(cap.lineas!.redes ?? []).map((r) => (
                          <div key={r.key} className="space-y-3">
                            <CampoNumero
                              id={`${ind.id}-p${k}-${r.key}`}
                              label={r.label}
                              unidad="soles"
                              valor={p.montos[r.key] ?? ""}
                              bloqueado={bloqueado}
                              onChange={(v) => setPub({ montos: { ...p.montos, [r.key]: v } })}
                            />
                            <CampoNumero
                              id={`${ind.id}-p${k}-${r.key}-dias`}
                              label="Días de publicidad"
                              unidad="numero"
                              opcional
                              valor={p.dias[r.key] ?? ""}
                              bloqueado={bloqueado}
                              onChange={(v) => setPub({ dias: { ...p.dias, [r.key]: v } })}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              {!bloqueado && <p className="mt-2 text-[13px] text-muted">Llena solo las redes donde se pagó.</p>}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                {!bloqueado ? (
                  <button type="button" onClick={() => cambiar({ pubs: [...f.pubs, pubVacia(cap)] })} className={btnSm.secondary}>
                    <Plus className="h-4 w-4" /> Otra {cap.lineas.label.toLowerCase()}
                  </button>
                ) : (
                  <span />
                )}
                {totalLineas > 0 && (
                  <p className="text-[14px] text-ink-2">
                    Total: <span className="font-bold tabular text-ink">{fmtNumero(totalLineas, "soles")}</span>
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Montos sueltos: venta 1, venta 2... */}
          {cap.lineas && !detallada && (
            <div>
              <div className="space-y-2">
                {f.lineas.map((l, k) => (
                  <div key={k} className="flex items-end gap-2">
                    <div className="min-w-0 flex-1">
                      <CampoNumero
                        id={`${ind.id}-l${k}`}
                        label={`${cap.lineas!.label} ${k + 1}`}
                        unidad={cap.lineas!.unidad}
                        valor={l}
                        bloqueado={bloqueado}
                        onChange={(v) => cambiar({ lineas: f.lineas.map((x, j) => (j === k ? v : x)) })}
                      />
                    </div>
                    {!bloqueado && f.lineas.length > 1 && (
                      <button
                        type="button"
                        onClick={() => cambiar({ lineas: f.lineas.filter((_, j) => j !== k) })}
                        aria-label={`Quitar ${cap.lineas!.label.toLowerCase()} ${k + 1}`}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-line-2 hover:text-bad"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                {!bloqueado ? (
                  <button type="button" onClick={() => cambiar({ lineas: [...f.lineas, ""] })} className={btnSm.secondary}>
                    <Plus className="h-4 w-4" /> Otra {cap.lineas.label.toLowerCase()}
                  </button>
                ) : (
                  <span />
                )}
                {f.lineas.length > 1 && (
                  <p className="text-[14px] text-ink-2">
                    Total: <span className="font-bold tabular text-ink">{fmtNumero(totalLineas, cap.lineas.unidad)}</span>
                  </p>
                )}
              </div>
            </div>
          )}

          {cap.items && precios && (
            <PreciosEditor
              indicadorId={ind.id}
              idBase={`${ind.id}-it`}
              it={cap.items}
              movs={movs}
              fecha={fecha}
              valorDe={(id) => numeroDe(f.items, id)}
              guardadoDe={(id) => numeroDe(inicial.items, id)}
              onChange={ponerPrecio}
              onGuardar={guardarProducto}
              alBorrar={(id) => ponerPrecio(id, inicial.items.find((x) => x.opcion === id)?.titulo ?? "", { numero: numeroDe(inicial.items, id), cantidad: cantidadDe(inicial.items, id) })}
            />
          )}
          {cap.items && !precios && (
            <ItemsEditor
              idBase={`${ind.id}-it`}
              areaId={areaId}
              it={cap.items}
              valor={f.items}
              usados={cap.items.tipos ? movs.flatMap((m) => itemsDe(ind, m)) : []}
              ocupadas={cap.items.unicaAlMes ? delMes.filter((m) => m.id !== existente?.id).flatMap((m) => itemsDe(ind, m).map((x) => x.opcion ?? "")).filter(Boolean) : undefined}
              onChange={(fn) => {
                setMsg(null);
                setF((x) => ({ ...x, items: fn(x.items) }));
              }}
              bloqueado={bloqueado}
              evidenciaObligatoria={cap.evidencia === "obligatoria"}
              subiendo={subiendo}
              onSubiendo={setSubiendo}
              error={msg && !msg.ok ? msg.t : null}
            />
          )}

          {cap.texto && (
            <div>
              <label htmlFor={`${ind.id}-texto`} className={labelCls}>
                {cap.texto.label} <span className="text-bad">*</span>
              </label>
              <input
                id={`${ind.id}-texto`}
                className={inputCls}
                value={f.detalle}
                maxLength={200}
                placeholder={cap.texto.ayuda}
                onChange={(e) => cambiar({ detalle: e.target.value })}
              />
            </div>
          )}

          {cap.campos && cap.campos.length > 0 && (
            <div
              className={cx(
                // items-end: si un título ocupa dos líneas (p. ej. con la semana), los campos siguen alineados
                "grid grid-cols-1 items-end gap-4",
                cap.campos.length > 1 && "sm:grid-cols-2",
                // Tres campos cortos (Facebook, Instagram, TikTok) van en una fila; si no, el primero ocupa todo el ancho
                cap.campos.length === 3 && cap.campos.every((c) => c.label.length <= 12)
                  ? "sm:grid-cols-3"
                  : cap.campos.length % 2 === 1 && "sm:[&>*:first-child]:col-span-2",
              )}
            >
              {cap.campos.map((c) => (
                <CampoNumero
                  key={c.key}
                  id={`${ind.id}-${c.key}`}
                  label={c.label}
                  // Semanal: el rango exacto de la semana junto al título del campo
                  nota={semanal && /semana/i.test(c.label) ? textoSemana(existente?.fecha ?? fecha) : undefined}
                  unidad={c.unidad}
                  opcional={c.opcional}
                  valor={f.valores[c.key] ?? ""}
                  bloqueado={bloqueado}
                  onChange={(v) => cambiar({ valores: { ...f.valores, [c.key]: v } })}
                />
              ))}
            </div>
          )}
        </fieldset>

        {cap.items?.opciones && cap.items.lista !== "fija" && !bloqueado && <EditarLista key={cap.items.opciones.length} indicadorId={ind.id} it={cap.items} />}

        {!cap.items?.evidencia && <EvidenciaEditor
          id={`${ind.id}-ev`}
          areaId={areaId}
          valor={f.evidencias}
          onChange={(fn) => {
            setMsg(null);
            setF((x) => ({ ...x, evidencias: fn(x.evidencias) }));
          }}
          obligatoria={cap.evidencia === "obligatoria"}
          disabled={bloqueado}
          onSubiendo={setSubiendo}
        />}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line-2 pt-4">
          {msg && (
            <p role="status" className={cx("mr-auto text-[14px]", msg.ok ? "inline-flex items-center gap-1 font-semibold text-ok" : "text-bad")}>
              {msg.ok && <Check className="h-4 w-4" />} {msg.t}
            </p>
          )}
          {bloqueado && cap.items?.tipos && (
            <button
              type="button"
              className={btn.primary}
              onClick={() => {
                setMsg(null);
                setEditando(true);
                setF((x) => ({ ...x, items: [...x.items, itemVacio()] }));
              }}
            >
              <Plus className="h-4 w-4" /> Agregar {cap.items.label.toLowerCase()}
            </button>
          )}
          {bloqueado ? (
            <button
              type="button"
              className={btn.secondary}
              onClick={() => {
                setMsg(null);
                setEditando(true);
              }}
            >
              <Pencil className="h-4 w-4" /> Editar
            </button>
          ) : (
            <>
              {existente && !precios && (
                <button
                  type="button"
                  className={btn.ghost}
                  onClick={() => {
                    setF(inicial);
                    setEditando(false);
                    setMsg(null);
                  }}
                >
                  Cancelar
                </button>
              )}
              <button type="submit" className={btn.primary} disabled={pendiente || subiendo || !cambio}>
                <Save className="h-4 w-4" /> {pendiente ? "Guardando…" : precios ? "Guardar todo" : existente ? "Guardar cambios" : "Guardar"}
              </button>
            </>
          )}
        </div>
      </form>

      {/* Estado de los vencimientos o del plan del año */}
      {cap.items?.modo === "vencimientos" && (
        <div className="px-5 pb-5">
          <CronogramaVencimientos it={cap.items} movs={movs} hoy={hoyMax} />
          <Link href="/cronograma/inocuidad" className={cx(btnSm.secondary, "mt-3")}>
            <CalendarRange className="h-4 w-4" /> Ver diagrama de Gantt
          </Link>
        </div>
      )}
      {cap.items?.modo === "plan" && (
        <div className="border-t border-line-2">
          <PlanAnual it={cap.items} movs={movs} hoy={hoyMax} />
        </div>
      )}

      {/* Registros del mes: clic en uno para verlo o editarlo */}
      <div className="mt-auto border-t border-line-2 bg-tint">
        {registros.length === 0 ? (
          <p className="px-5 py-3.5 text-[13px] text-muted">Sin registros en {mesLabel.toLowerCase()}</p>
        ) : (
          <>
            <ul className="divide-y divide-line-2">
              {visibles.map((m) => {
                const nEv = partirEvidencias(m.evidencia).length;
                const actual = porRango ? m.fecha <= fecha && (m.fecha_hasta ?? m.fecha) >= fecha : m.fecha === fecha;
                return (
                  <li key={m.id} className={cx("flex items-center gap-1 pr-3 text-[14px]", actual && "bg-white")}>
                    <button
                      type="button"
                      onClick={() => irA(m.fecha)}
                      title={semanal ? `Semana ${textoSemana(m.fecha)}` : actual ? undefined : "Ver este día"}
                      className={cx("flex min-w-0 flex-1 items-center gap-3 px-5 py-2.5 text-left", !actual && "hover:text-brand")}
                    >
                      <span className={cx("shrink-0 capitalize", porRango ? "w-[150px]" : "w-[86px]", actual ? "font-semibold text-brand" : "text-ink-2")}>
                        {porRango && m.fecha_hasta && m.fecha_hasta !== m.fecha ? `${fechaCorta(m.fecha)} – ${fechaCorta(m.fecha_hasta)}` : fechaCorta(m.fecha)}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium tabular text-ink">{resumen(ind, m)}</span>
                    </button>
                    {nEv > 0 && (
                      <button
                        type="button"
                        onClick={() => verEvidenciaDe(m)}
                        className="inline-flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 text-[12px] text-muted hover:bg-white hover:text-brand"
                        title={`Ver evidencia (${nEv})`}
                        aria-label={`Ver evidencia del ${fechaCorta(m.fecha)}`}
                      >
                        <Paperclip className="h-3.5 w-3.5" /> {nEv}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => borrar(m)}
                      disabled={pendiente}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-white hover:text-bad"
                      aria-label={`Borrar el registro del ${fechaCorta(m.fecha)}`}
                      title="Borrar"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
            {registros.length > 5 && (
              <button
                type="button"
                onClick={() => setVerTodos((v) => !v)}
                className="flex w-full items-center justify-center gap-1 border-t border-line-2 py-2 text-[13px] font-semibold text-brand hover:bg-white"
              >
                {verTodos ? "Ver menos" : `Ver los ${registros.length} registros`}
                <ChevronDown className={cx("h-4 w-4 transition", verTodos && "rotate-180")} />
              </button>
            )}
          </>
        )}
      </div>
      {visorReg.visor}
    </section>
  );
}

/** Presupuesto del mes (Publicidad pagada): lo registra el área con lo que recibió de Gerencia. */
function Presupuesto({
  ind,
  empresaId,
  fecha,
  movs,
  onGuardado,
}: {
  ind: Indicador;
  empresaId: number;
  fecha: string;
  movs: Movimiento[];
  onGuardado: (m: Movimiento) => void;
}) {
  const cap = ind.captura!;
  const key = cap.presupuesto!.key;
  const ultimo = movs.filter((m) => m.tipo === "presupuesto").sort(cronologico).at(-1);
  const actual = ultimo?.valores[key] ?? null;
  const [editar, setEditar] = useState(actual === null);
  const [valor, setValor] = useState(actual === null ? "" : String(actual));
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  const gastado = movs.filter((m) => m.tipo === "registro").reduce((s, m) => s + (m.valores[cap.lineas?.key ?? ""] ?? 0), 0);

  if (!editar && actual !== null) {
    const pct = actual > 0 ? (gastado / actual) * 100 : null;
    return (
      <div className="border-b border-line-2 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px]">
          <Wallet className="h-4 w-4 text-brand" />
          <span className="text-ink-2">{cap.presupuesto!.label}:</span>
          <span className="font-bold tabular text-ink">{fmtNumero(actual, "soles")}</span>
          <span className="text-muted">· gastado {fmtNumero(gastado, "soles")}</span>
          <button type="button" onClick={() => setEditar(true)} className="ml-auto inline-flex items-center gap-1 text-[13px] font-semibold text-brand hover:underline">
            <Pencil className="h-3.5 w-3.5" /> Editar
          </button>
        </div>
        {pct !== null && (
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line-2" role="img" aria-label={`${Math.round(pct)} % del presupuesto gastado`}>
            <span className={cx("block h-full rounded-full", pct > 100 ? "bg-bad" : "bg-brand")} style={{ width: `${Math.min(100, pct)}%` }} />
          </div>
        )}
      </div>
    );
  }

  const cambio = aNumero(valor) !== actual;
  return (
    <form
      className="flex flex-wrap items-end gap-3 border-b border-line-2 bg-gold-50/60 px-5 py-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const r = await guardarMovimiento({ id: ultimo?.id, indicadorId: ind.id, empresaId, fecha, tipo: "presupuesto", valores: { [key]: aNumero(valor) } });
          if (!r.ok) {
            setError(r.error);
            return;
          }
          onGuardado(r.movimiento);
          setEditar(false);
        });
      }}
    >
      <div className="min-w-[180px] flex-1">
        <CampoNumero id={`${ind.id}-presupuesto`} label={`${cap.presupuesto!.label} (recibido de Gerencia)`} unidad="soles" valor={valor} onChange={setValor} />
      </div>
      {actual !== null && (
        <button
          type="button"
          className={btn.ghost}
          onClick={() => {
            setValor(String(actual));
            setEditar(false);
          }}
        >
          Cancelar
        </button>
      )}
      <button type="submit" className={btn.secondary} disabled={pendiente || !cambio || aNumero(valor) === null}>
        <Save className="h-4 w-4" /> {pendiente ? "Guardando…" : "Guardar presupuesto"}
      </button>
      {error && <p className="basis-full text-[13px] text-bad">{error}</p>}
    </form>
  );
}

function detalleRatio(ind: Indicador, v: Record<string, number | null>) {
  const num = ind.campos.find((c) => c.rol === "num");
  const den = ind.campos.find((c) => c.rol === "den");
  if (!num || !den) return "";
  if (ind.unidad === "soles") return `${fmtNumero(v[num.key] ?? 0, "soles")} entre ${v[den.key] == null ? "—" : fmtNumero(v[den.key]!)}`;
  const u = num.unidad === "soles" ? "soles" : "numero";
  return `${fmtNumero(v[num.key] ?? 0, u)} de ${v[den.key] == null ? "—" : fmtNumero(v[den.key]!, u)}`;
}

/** Texto corto de un registro para la lista. */
function resumen(ind: Indicador, m: Movimiento) {
  const cap = ind.captura!;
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

/** Campo numérico con la unidad a un costado (S/, N.º, de 5). Bloqueado: se lee, no se edita. */
function CampoNumero({
  id,
  label,
  nota,
  unidad,
  valor,
  onChange,
  opcional,
  bloqueado,
}: {
  id: string;
  label: string;
  /** Texto corto junto al título (p. ej. la semana: «lun 23 nov. – dom 29 nov.») */
  nota?: string;
  unidad: UnidadCampo;
  valor: string;
  onChange: (v: string) => void;
  opcional?: boolean;
  bloqueado?: boolean;
}) {
  const prefijo = unidad === "soles" ? "S/" : unidad === "posicion" ? "N.º" : null;
  const sufijo = unidad === "rating" ? "de 5" : null;
  const step = "any"; // se acepta cualquier decimal tal como lo escriban (3.78); el servidor valida enteros en cantidades
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {label}
        {nota && <span className="ml-1.5 inline-block whitespace-nowrap rounded-md bg-gold-50 px-1.5 py-0.5 text-[12px] font-semibold text-ink-2">{nota}</span>}
        {opcional && <span className="ml-1 font-normal text-muted">(opcional)</span>}
      </label>
      <div
        className={cx(
          "flex h-11 overflow-hidden rounded-xl border transition-[border-color,box-shadow]",
          bloqueado
            ? "border-line bg-tint"
            : "border-field-line bg-field hover:border-ink-2 focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15",
        )}
      >
        {prefijo && <span className="grid min-w-[46px] place-items-center border-r border-line bg-tint px-2 text-[14px] font-semibold text-ink-2">{prefijo}</span>}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={unidad === "posicion" ? 1 : 0}
          max={unidad === "rating" ? 5 : undefined}
          step={step}
          value={valor}
          disabled={bloqueado}
          onChange={(e) => onChange(e.target.value)}
          className="h-full w-full min-w-0 bg-transparent px-3.5 text-[16px] font-medium tabular text-ink outline-none disabled:text-ink"
        />
        {bloqueado && <Lock className="mr-3 h-3.5 w-3.5 shrink-0 self-center text-faint" aria-hidden />}
        {sufijo && <span className="grid place-items-center whitespace-nowrap border-l border-line bg-tint px-3 text-[13px] text-ink-2">{sufijo}</span>}
      </div>
    </div>
  );
}
