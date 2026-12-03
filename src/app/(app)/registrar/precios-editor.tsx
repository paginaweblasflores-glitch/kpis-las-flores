"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Save, Trash2, X } from "lucide-react";
import { btnSm, cx, inputSmCls, labelCls } from "@/components/ui";
import { Desplegable } from "@/components/desplegable";
import { UNIDADES_COMPRA, nombreUnidad, preciosEn } from "@/lib/diario";
import { fmtNumero } from "@/lib/format";
import { editarOpcion, fijarUnidad } from "./diario-actions";
import type { ItemsCaptura, Movimiento } from "@/lib/types";

const icono = "grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-line-2 disabled:opacity-50";

/** Precios: todos los productos a la vista; cada uno se guarda solo, cuando cambia su precio. */
export function PreciosEditor({
  indicadorId,
  idBase,
  it,
  movs,
  fecha,
  valorDe,
  guardadoDe,
  cantidadDe,
  cantidadGuardadaDe,
  onChange,
  onGuardar,
  alBorrar,
}: {
  indicadorId: number;
  idBase: string;
  it: ItemsCaptura;
  movs: Movimiento[];
  fecha: string;
  /** Lo escrito en la fila */
  valorDe: (id: string) => string;
  /** Lo ya guardado ese día */
  guardadoDe: (id: string) => string;
  /** Cantidad escrita y guardada (productos que compra Logística) */
  cantidadDe: (id: string) => string;
  cantidadGuardadaDe: (id: string) => string;
  onChange: (id: string, nombre: string, cambio: { numero?: string; cantidad?: string }) => void;
  /** Devuelve el error, o null si se guardó */
  onGuardar: (id: string) => Promise<string | null>;
  alBorrar: (id: string) => void;
}) {
  const ops = it.opciones ?? [];
  if (!ops.length) return null; // primero se definen los productos (EditarLista)
  const ultimos = preciosEn(it, movs, "0000-00-00", fecha);

  return (
    <div>
      <p className={labelCls}>Precio actual{ops.some((o) => o.logistica) && " (los de Logística, con la cantidad comprada)"}</p>
      <ul className="divide-y divide-line-2 rounded-xl border border-line">
        {ultimos.map((x) => {
          // El registro inmediatamente anterior al último
          const dif = x.fecha ? (preciosEn(it, movs, x.fecha, fecha).find((y) => y.id === x.id)?.dif ?? null) : null;
          return (
            <FilaPrecio
              key={x.id}
              idBase={`${idBase}-p-${x.id}`}
              nombre={<NombreProducto indicadorId={indicadorId} id={x.id} nombre={x.nombre} htmlFor={`${idBase}-p-${x.id}`} alBorrar={() => alBorrar(x.id)} />}
              producto={x.nombre}
              ultimo={x.precio}
              fechaUltimo={x.fecha}
              dif={dif}
              valor={valorDe(x.id)}
              guardado={guardadoDe(x.id)}
              logistica={Boolean(x.logistica)}
              unidad={x.unidad}
              indicadorId={indicadorId}
              opcionId={x.id}
              cantidad={cantidadDe(x.id)}
              cantidadGuardada={cantidadGuardadaDe(x.id)}
              onChange={(c) => onChange(x.id, x.nombre, c)}
              onGuardar={() => onGuardar(x.id)}
            />
          );
        })}
      </ul>
      <p className="mt-1.5 text-[12.5px] text-muted">
        Anota solo el producto que subió o bajó y guárdalo.{ops.some((o) => o.logistica) && " En los de Logística anota cada compra: cantidad y precio en su unidad (saco, pack…); el total sale solo."}
      </p>
    </div>
  );
}

function FilaPrecio({
  idBase,
  nombre,
  producto,
  ultimo,
  fechaUltimo,
  dif,
  valor,
  guardado,
  logistica,
  unidad,
  indicadorId,
  opcionId,
  cantidad,
  cantidadGuardada,
  onChange,
  onGuardar,
}: {
  idBase: string;
  nombre: React.ReactNode;
  producto: string;
  ultimo: number | null;
  fechaUltimo: string | null;
  dif: number | null;
  valor: string;
  guardado: string;
  logistica: boolean;
  /** Unidad de compra (saco, litro...) */
  unidad?: string;
  indicadorId: number;
  opcionId: string;
  cantidad: string;
  cantidadGuardada: string;
  onChange: (c: { numero?: string; cantidad?: string }) => void;
  onGuardar: () => Promise<string | null>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);
  const [pendiente, start] = useTransition();
  const router = useRouter();
  // Sin unidad todavía: se elige una vez y queda fija para siempre
  const sinUnidad = logistica && !unidad;
  const elegirUnidad = (u: string) => {
    if (!u || !confirm(`¿${producto} se compra por ${nombreUnidad(u, 1)}? Quedará fija: siempre anotarás la cantidad en ${nombreUnidad(u)}.`)) return;
    setError(null);
    start(async () => {
      const r = await fijarUnidad(indicadorId, opcionId, u);
      if (!r.ok) setError(r.error ?? "No se pudo guardar la unidad.");
      else router.refresh();
    });
  };
  const n = Number(valor.trim().replace(",", "."));
  const q = Number(cantidad.trim().replace(",", "."));
  const cambio = valor.trim() !== "" && (n !== Number(guardado || NaN) || (logistica && q !== Number(cantidadGuardada || NaN)));
  // Total de la compra: cantidad × precio
  const total = logistica && valor.trim() !== "" && cantidad.trim() !== "" && Number.isFinite(n * q) ? Math.round(n * q * 100) / 100 : null;
  const guardadoYa = listo && !cambio && valor.trim() !== "";

  const guardar = () => {
    if (!cambio || pendiente) return;
    setError(null);
    start(async () => {
      const e = await onGuardar();
      setError(e);
      setListo(!e);
    });
  };

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2">
      <div className="min-w-[170px] flex-1">
        {nombre}
        <p className="text-[12px] text-muted">
          {ultimo === null ? (
            "Sin precio"
          ) : (
            <>
              Último: <span className="font-semibold tabular text-ink-2">{fmtNumero(ultimo, "soles")}</span>
              {logistica && unidad && ` por ${nombreUnidad(unidad, 1)}`}
              {fechaUltimo && ` · ${fechaUltimo.slice(8)}/${fechaUltimo.slice(5, 7)}`}
              {dif !== null && dif !== 0 && (
                <span className={cx("ml-1.5 font-semibold tabular", dif > 0 ? "text-bad" : "text-ok")}>
                  {dif > 0 ? "subió" : "bajó"} {fmtNumero(Math.abs(dif), "soles")}
                </span>
              )}
            </>
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {sinUnidad && (
          <div className="w-[118px]">
            <Desplegable
              ariaLabel={`Unidad de compra de ${producto}`}
              value=""
              onChange={elegirUnidad}
              placeholder="Unidad…"
              variante="campoSm"
              anchoMin={140}
              disabled={pendiente}
              opciones={Object.entries(UNIDADES_COMPRA).map(([v, [sing]]) => ({ value: v, label: sing }))}
            />
          </div>
        )}
        {logistica && (
          <input
            aria-label={`Cantidad comprada de ${producto}`}
            disabled={sinUnidad}
            title={sinUnidad ? "Primero elige la unidad" : undefined}
            placeholder="Cantidad"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            className="h-10 w-[96px] rounded-xl border-[1.5px] border-field-line bg-field px-2.5 disabled:opacity-50 text-[15px] font-medium tabular text-ink outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
            value={cantidad}
            onChange={(e) => {
              setListo(false);
              setError(null);
              onChange({ cantidad: e.target.value });
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              guardar();
            }}
          />
        )}
        {logistica && !sinUnidad && <span className="min-w-[62px] text-[13px] text-ink-2">{nombreUnidad(unidad, Number.isFinite(q) ? q : 2)}</span>}
        <span className="flex h-10 w-[124px] overflow-hidden rounded-xl border-[1.5px] border-field-line bg-field focus-within:border-brand focus-within:ring-4 focus-within:ring-brand/15">
          <span className="grid min-w-[36px] place-items-center border-r border-line bg-tint px-2 text-[13px] font-semibold text-ink-2">S/</span>
          <input
            id={idBase}
            aria-label={`Precio de ${producto}`}
            placeholder={logistica ? "Precio" : undefined}
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            className="h-full w-full min-w-0 bg-transparent px-2.5 text-[15px] font-medium tabular text-ink outline-none"
            value={valor}
            onChange={(e) => {
              setListo(false);
              setError(null);
              onChange({ numero: e.target.value });
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault(); // Enter guarda solo este producto
              guardar();
            }}
          />
        </span>
        {logistica && unidad && <span className="text-[13px] text-muted">por {nombreUnidad(unidad, 1)}</span>}
        {logistica && (
          <span className="min-w-[92px] text-[13px] text-ink-2">
            = <span className="font-semibold tabular text-ink">{total === null ? "—" : fmtNumero(total, "soles")}</span>
          </span>
        )}
        <button type="button" onClick={guardar} disabled={!cambio || pendiente} aria-label={`Guardar precio de ${producto}`} title="Guardar precio" className={cx(btnSm.secondary, "h-10 w-10 p-0 disabled:opacity-50")}>
          {guardadoYa ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
        </button>
      </div>
      {error && (
        <p role="alert" className="w-full text-[12.5px] text-bad">
          {error}
        </p>
      )}
      {guardadoYa && (
        <p role="status" className="w-full text-right text-[12.5px] font-semibold text-ok">
          Guardado
        </p>
      )}
    </li>
  );
}

/** Nombre de un producto de la lista, con editar y eliminar. */
function NombreProducto({ indicadorId, id, nombre, htmlFor, alBorrar }: { indicadorId: number; id: string; nombre: string; htmlFor: string; alBorrar: () => void }) {
  const [texto, setTexto] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  const router = useRouter();

  function guardar(nuevo: string | null, listo: () => void) {
    setError(null);
    start(async () => {
      const r = await editarOpcion(indicadorId, id, nuevo);
      if (!r.ok) {
        setError(r.error ?? "No se pudo guardar.");
        return;
      }
      listo();
      router.refresh();
    });
  }
  function cerrar() {
    setError(null);
    setTexto(null);
  }
  function renombrar() {
    const n = (texto ?? "").trim();
    if (!n) return setError("Escribe el nombre.");
    if (n === nombre) return cerrar();
    guardar(n, () => setTexto(null));
  }

  return (
    <div>
      <div className="flex items-center gap-1">
        {texto === null ? (
          <>
            <label htmlFor={htmlFor} className="min-w-0 text-[14px] font-medium text-ink">
              {nombre}
            </label>
            <button
              type="button"
              disabled={pendiente}
              onClick={() => {
                setError(null);
                setTexto(nombre);
              }}
              aria-label={`Editar nombre de ${nombre}`}
              title="Editar nombre"
              className={cx(icono, "hover:text-brand")}
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={pendiente}
              onClick={() => confirm(`¿Eliminar «${nombre}»? Sale de la lista y de los gráficos de los tres negocios.`) && guardar(null, alBorrar)}
              aria-label={`Eliminar ${nombre}`}
              title="Eliminar"
              className={cx(icono, "hover:text-bad")}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        ) : (
          <>
            <input
              autoFocus
              aria-label={`Nuevo nombre de ${nombre}`}
              className={inputSmCls}
              maxLength={120}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault(); // no envía los precios
                  if (!pendiente) renombrar();
                }
                if (e.key === "Escape") cerrar();
              }}
            />
            <button type="button" disabled={pendiente} onClick={renombrar} aria-label="Guardar nombre" title="Guardar" className={cx(icono, "text-brand")}>
              <Check className="h-4 w-4" />
            </button>
            <button type="button" disabled={pendiente} onClick={cerrar} aria-label="Cancelar" title="Cancelar" className={icono}>
              <X className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-[12.5px] text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
