"use client";

import { useMemo, useState, useTransition } from "react";
import { CalendarDays, Check, ChevronDown, Paperclip, Pencil, Plus, Save, Trash2, Wallet, X } from "lucide-react";
import { agregar, principalDe } from "@/lib/diario";
import { esEvidenciaValida, partirEvidencias } from "@/lib/evidencia";
import { fmtNumero } from "@/lib/format";
import { btn, btnSm, cx, inputCls, labelCls } from "@/components/ui";
import { EvidenciaEditor } from "@/components/evidencia-editor";
import { eliminarMovimiento, guardarMovimiento } from "./diario-actions";
import type { Indicador, Movimiento, UnidadCampo } from "@/lib/types";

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

/** Registro diario: cada indicador se guarda por separado, cuando el área quiera. */
export function RegistroDiario(props: {
  empresaId: number;
  areaId: number;
  indicadores: Indicador[];
  movimientos: Movimiento[];
  hoy: string;
  mesLabel: string;
}) {
  const [movs, setMovs] = useState(props.movimientos);
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
      {props.indicadores.map((ind) => (
        <TarjetaIndicador
          key={ind.id}
          ind={ind}
          empresaId={props.empresaId}
          areaId={props.areaId}
          hoy={props.hoy}
          mesLabel={props.mesLabel}
          movs={movs.filter((m) => m.indicador_id === ind.id)}
          onGuardado={(m) => setMovs((l) => [m, ...l.filter((x) => x.id !== m.id)])}
          onBorrado={(id) => setMovs((l) => l.filter((x) => x.id !== id))}
        />
      ))}
    </div>
  );
}

interface Form {
  id?: string;
  fecha: string;
  lineas: string[];
  valores: Record<string, string>;
  detalle: string;
  evidencias: string[];
}

function TarjetaIndicador({
  ind,
  empresaId,
  areaId,
  hoy,
  mesLabel,
  movs,
  onGuardado,
  onBorrado,
}: {
  ind: Indicador;
  empresaId: number;
  areaId: number;
  hoy: string;
  mesLabel: string;
  movs: Movimiento[];
  onGuardado: (m: Movimiento) => void;
  onBorrado: (id: string) => void;
}) {
  const cap = ind.captura!;
  const vacio = (): Form => ({
    fecha: hoy,
    lineas: cap.lineas ? [""] : [],
    valores: Object.fromEntries((cap.campos ?? []).map((c) => [c.key, ""])),
    detalle: "",
    evidencias: [],
  });
  const [f, setF] = useState<Form>(vacio);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [verTodos, setVerTodos] = useState(false);
  const [pendiente, start] = useTransition();

  const registros = movs.filter((m) => m.tipo === "registro").sort((a, b) => (a.fecha === b.fecha ? b.creado_en.localeCompare(a.creado_en) : b.fecha.localeCompare(a.fecha)));
  const mes = useMemo(() => agregar(ind, movs), [ind, movs]);
  const totalMes = principalDe(ind, mes);
  const editando = Boolean(f.id);

  const cambiar = (p: Partial<Form>) => {
    setMsg(null);
    setF((x) => ({ ...x, ...p }));
  };

  const totalLineas = f.lineas.map(aNumero).reduce<number>((a, b) => a + (b ?? 0), 0);

  const guardar = () => {
    setMsg(null);
    start(async () => {
      const r = await guardarMovimiento({
        id: f.id,
        indicadorId: ind.id,
        empresaId,
        fecha: f.fecha,
        tipo: "registro",
        lineas: f.lineas.map(aNumero).filter((x): x is number => x !== null),
        valores: Object.fromEntries(Object.entries(f.valores).map(([k, v]) => [k, aNumero(v)])),
        detalle: f.detalle,
        evidencia: f.evidencias.map((x) => x.trim()).filter(Boolean),
      });
      if (!r.ok) {
        setMsg({ ok: false, t: r.error });
        return;
      }
      onGuardado(r.movimiento);
      setF(vacio());
      setMsg({ ok: true, t: r.mensaje });
    });
  };

  const corregir = (m: Movimiento) => {
    setMsg(null);
    setF({
      id: m.id,
      fecha: m.fecha,
      lineas: m.lineas?.length ? m.lineas.map(String) : cap.lineas ? [""] : [],
      valores: Object.fromEntries((cap.campos ?? []).map((c) => [c.key, m.valores[c.key] == null ? "" : String(m.valores[c.key])])),
      detalle: m.detalle ?? "",
      evidencias: partirEvidencias(m.evidencia).filter((x) => esEvidenciaValida(x, areaId)),
    });
    document.getElementById(`ind-${ind.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const borrar = (m: Movimiento) => {
    if (!confirm("¿Borrar este registro?")) return;
    start(async () => {
      const r = await eliminarMovimiento(m.id);
      if (!r.ok) {
        setMsg({ ok: false, t: r.error ?? "No se pudo borrar." });
        return;
      }
      onBorrado(m.id);
      if (f.id === m.id) setF(vacio());
      setMsg({ ok: true, t: "Borrado" });
    });
  };

  const visibles = verTodos ? registros : registros.slice(0, 5);

  return (
    <section id={`ind-${ind.id}`} className="flex scroll-mt-6 flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-card">
      <header className="flex items-start gap-3 border-b border-line-2 px-5 py-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-[16.5px] font-semibold text-ink">{ind.nombre}</h3>
          <p className="mt-0.5 text-[13px] text-muted">{ind.dato}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[11.5px] font-semibold uppercase tracking-wider text-muted">{mesLabel}</p>
          <p className="text-[18px] font-bold tabular text-ink">{totalMes === null ? "—" : fmtNumero(totalMes, ind.unidad)}</p>
          {ind.calculo === "ratio" && mes && <p className="text-[12px] text-muted">{detalleRatio(ind, mes)}</p>}
        </div>
      </header>

      {cap.presupuesto && <Presupuesto ind={ind} empresaId={empresaId} hoy={hoy} movs={movs} onGuardado={onGuardado} />}

      <form
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
      >
        {editando && (
          <p className="flex items-center gap-2 rounded-xl bg-gold-50 px-3 py-2 text-[13px] font-medium text-ink">
            <Pencil className="h-4 w-4 text-ink-2" /> Corrigiendo el registro del {fechaCorta(f.fecha)}
          </p>
        )}

        {/* Montos sueltos: venta 1, venta 2... */}
        {cap.lineas && (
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
                      onChange={(v) => cambiar({ lineas: f.lineas.map((x, j) => (j === k ? v : x)) })}
                    />
                  </div>
                  {f.lineas.length > 1 && (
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
              <button type="button" onClick={() => cambiar({ lineas: [...f.lineas, ""] })} className={btnSm.secondary}>
                <Plus className="h-4 w-4" /> Otra {cap.lineas.label.toLowerCase()}
              </button>
              {f.lineas.length > 1 && (
                <p className="text-[13.5px] text-ink-2">
                  Total: <span className="font-bold tabular text-ink">{fmtNumero(totalLineas, cap.lineas.unidad)}</span>
                </p>
              )}
            </div>
          </div>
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
              "grid grid-cols-1 gap-4",
              cap.campos.length > 1 && "sm:grid-cols-2",
              // Tres campos cortos (Facebook, Instagram, TikTok) van en una fila; si no, el primero ocupa todo el ancho
              cap.campos.length === 3 && cap.campos.every((c) => c.label.length <= 12) ? "sm:grid-cols-3" : cap.campos.length % 2 === 1 && "sm:[&>*:first-child]:col-span-2",
            )}
          >
            {cap.campos.map((c) => (
              <CampoNumero
                key={c.key}
                id={`${ind.id}-${c.key}`}
                label={c.label}
                unidad={c.unidad}
                opcional={c.opcional}
                valor={f.valores[c.key] ?? ""}
                onChange={(v) => cambiar({ valores: { ...f.valores, [c.key]: v } })}
              />
            ))}
          </div>
        )}

        <EvidenciaEditor
          id={`${ind.id}-ev`}
          areaId={areaId}
          valor={f.evidencias}
          onChange={(fn) => {
            setMsg(null);
            setF((x) => ({ ...x, evidencias: fn(x.evidencias) }));
          }}
          obligatoria={cap.evidencia === "obligatoria"}
          onSubiendo={setSubiendo}
        />

        <div className="flex flex-wrap items-center gap-3 border-t border-line-2 pt-4">
          <label className="relative inline-flex items-center">
            <span className="sr-only">Fecha</span>
            <CalendarDays className="pointer-events-none absolute left-3 h-4 w-4 text-muted" />
            <input
              type="date"
              value={f.fecha}
              max={hoy}
              onChange={(e) => cambiar({ fecha: e.target.value || hoy })}
              className={cx(inputCls, "h-11 w-[170px] pl-9 text-[14px]")}
            />
          </label>
          <button type="submit" className={cx(btn.primary, "ml-auto")} disabled={pendiente || subiendo}>
            <Save className="h-4 w-4" /> {pendiente ? "Guardando…" : editando ? "Guardar corrección" : "Guardar"}
          </button>
          {editando && (
            <button type="button" className={btn.ghost} onClick={() => setF(vacio())}>
              Cancelar
            </button>
          )}
          {msg && (
            <p role="status" className={cx("basis-full text-[13.5px]", msg.ok ? "inline-flex items-center gap-1 font-semibold text-ok" : "text-bad")}>
              {msg.ok && <Check className="h-4 w-4" />} {msg.t}
            </p>
          )}
        </div>
      </form>

      {/* Registros del mes */}
      <div className="mt-auto border-t border-line-2 bg-tint">
        {registros.length === 0 ? (
          <p className="px-5 py-3.5 text-[13px] text-muted">Sin registros en {mesLabel.toLowerCase()}</p>
        ) : (
          <>
            <ul className="divide-y divide-line-2">
              {visibles.map((m) => {
                const deHoy = diaLima(m.creado_en) === hoy;
                const nEv = partirEvidencias(m.evidencia).length;
                return (
                  <li key={m.id} className="flex items-center gap-3 px-5 py-2.5 text-[13.5px]">
                    <span className="w-[86px] shrink-0 capitalize text-ink-2">{fechaCorta(m.fecha)}</span>
                    <span className="min-w-0 flex-1 truncate font-medium tabular text-ink">{resumen(ind, m)}</span>
                    {nEv > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 text-[12px] text-muted" title={`${nEv} evidencia(s)`}>
                        <Paperclip className="h-3.5 w-3.5" /> {nEv}
                      </span>
                    )}
                    {deHoy && (
                      <span className="flex shrink-0 gap-0.5">
                        <button type="button" onClick={() => corregir(m)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-white hover:text-brand" aria-label="Corregir" title="Corregir">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => borrar(m)} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-white hover:text-bad" aria-label="Borrar" title="Borrar">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    )}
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
    </section>
  );
}

/** Presupuesto del mes (Publicidad pagada): lo registra el área con lo que recibió de Gerencia. */
function Presupuesto({
  ind,
  empresaId,
  hoy,
  movs,
  onGuardado,
}: {
  ind: Indicador;
  empresaId: number;
  hoy: string;
  movs: Movimiento[];
  onGuardado: (m: Movimiento) => void;
}) {
  const cap = ind.captura!;
  const key = cap.presupuesto!.key;
  const ultimo = movs
    .filter((m) => m.tipo === "presupuesto")
    .sort((a, b) => (a.fecha === b.fecha ? a.creado_en.localeCompare(b.creado_en) : a.fecha.localeCompare(b.fecha)))
    .at(-1);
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
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]">
          <Wallet className="h-4 w-4 text-brand" />
          <span className="text-ink-2">{cap.presupuesto!.label}:</span>
          <span className="font-bold tabular text-ink">{fmtNumero(actual, "soles")}</span>
          <span className="text-muted">· gastado {fmtNumero(gastado, "soles")}</span>
          <button type="button" onClick={() => setEditar(true)} className="ml-auto text-[13px] font-semibold text-brand hover:underline">
            Cambiar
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

  return (
    <form
      className="flex flex-wrap items-end gap-3 border-b border-line-2 bg-gold-50/60 px-5 py-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const r = await guardarMovimiento({ indicadorId: ind.id, empresaId, fecha: hoy, tipo: "presupuesto", valores: { [key]: aNumero(valor) } });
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
      <button type="submit" className={btn.secondary} disabled={pendiente}>
        <Save className="h-4 w-4" /> {pendiente ? "Guardando…" : "Guardar presupuesto"}
      </button>
      {actual !== null && (
        <button type="button" className={btn.ghost} onClick={() => setEditar(false)}>
          Cancelar
        </button>
      )}
      {error && <p className="basis-full text-[13px] text-bad">{error}</p>}
    </form>
  );
}

function diaLima(iso: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

function detalleRatio(ind: Indicador, v: Record<string, number | null>) {
  const num = ind.campos.find((c) => c.rol === "num");
  const den = ind.campos.find((c) => c.rol === "den");
  if (!num || !den) return "";
  const u = num.unidad === "soles" ? "soles" : "numero";
  return `${fmtNumero(v[num.key] ?? 0, u)} de ${v[den.key] == null ? "—" : fmtNumero(v[den.key]!, u)}`;
}

/** Texto corto de un registro para la lista. */
function resumen(ind: Indicador, m: Movimiento) {
  const cap = ind.captura!;
  const partes: string[] = [];
  if (m.detalle) partes.push(m.detalle);
  if (cap.lineas) {
    const l = m.lineas ?? [];
    const total = fmtNumero(m.valores[cap.lineas.key] ?? 0, cap.lineas.unidad);
    partes.push(l.length > 1 ? `${l.length} ${cap.lineas.label.toLowerCase()}s · ${total}` : total);
  }
  for (const c of cap.campos ?? []) {
    const v = m.valores[c.key];
    if (v == null) continue;
    partes.push(`${c.label.replace(/ \(.*\)$/, "").replace(/ del día| de la semana| en el CRM/, "")}: ${fmtNumero(v, c.unidad)}`);
  }
  return partes.join(" · ");
}

/** Campo numérico con la unidad a un costado (S/, N.º, de 5). */
function CampoNumero({
  id,
  label,
  unidad,
  valor,
  onChange,
  opcional,
}: {
  id: string;
  label: string;
  unidad: UnidadCampo;
  valor: string;
  onChange: (v: string) => void;
  opcional?: boolean;
}) {
  const prefijo = unidad === "soles" ? "S/" : unidad === "posicion" ? "N.º" : null;
  const sufijo = unidad === "rating" ? "de 5" : null;
  const step = unidad === "soles" ? "0.01" : unidad === "rating" ? "0.1" : "1";
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {label}
        {opcional && <span className="ml-1 font-normal text-muted">(opcional)</span>}
      </label>
      <div className="flex h-11 overflow-hidden rounded-xl border-[1.5px] border-field-line bg-field shadow-[inset_0_1px_2px_rgb(24_33_30/0.06)] transition-[border-color,box-shadow] hover:border-[#93a39a] focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
        {prefijo && <span className="grid min-w-[46px] place-items-center border-r border-line bg-tint px-2 text-[13.5px] font-semibold text-ink-2">{prefijo}</span>}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={unidad === "posicion" ? 1 : 0}
          max={unidad === "rating" ? 5 : undefined}
          step={step}
          value={valor}
          onChange={(e) => onChange(e.target.value)}
          className="h-full w-full min-w-0 bg-transparent px-3.5 text-[15px] font-medium tabular text-ink outline-none"
        />
        {sufijo && <span className="grid place-items-center whitespace-nowrap border-l border-line bg-tint px-3 text-[13px] text-ink-2">{sufijo}</span>}
      </div>
    </div>
  );
}
