"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, CheckCircle2, MessageSquareWarning } from "lucide-react";
import { AreaIcon } from "@/components/iconos";
import { Card, EmpresaChip, btn, btnSm, labelCls, textareaCls } from "@/components/ui";
import type { Empresa, EstadoRevision } from "@/lib/types";
import { revisarRegistros } from "./revision-actions";

interface FilaRevision {
  id: string;
  version: string;
  fecha: string;
  indicador: string;
  dato: string;
  registro: string;
  motivo: string | null;
  revisado: string | null;
  evidencia: React.ReactNode;
}

export interface GrupoRevision {
  clave: string;
  area: string;
  icono: string | null;
  empresa: Empresa;
  filas: FilaRevision[];
}

export function BandejaRevision({ grupos, estado }: { grupos: GrupoRevision[]; estado: EstadoRevision }) {
  const router = useRouter();
  const [observando, setObservando] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  /** Mensaje junto al grupo donde se hizo clic */
  const [error, setError] = useState<{ clave: string; texto: string } | null>(null);
  const [pendiente, start] = useTransition();

  const revisar = (clave: string, filas: FilaRevision[], decision: "validado" | "observado") => {
    setError(null);
    start(async () => {
      const r = await revisarRegistros(filas.map((f) => ({ id: f.id, version: f.version })), decision, motivo).catch(() => ({ ok: false, error: "No se pudo guardar. Revisa tu conexión." }));
      if (r.ok) {
        setObservando(null);
        setMotivo("");
      } else setError({ clave, texto: r.error ?? "No se pudo guardar." });
      router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      {grupos.map((g) => (
        <Card key={g.clave} className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line-2 px-5 py-3.5">
            <AreaIcon icono={g.icono} className="h-5 w-5 text-brand" />
            <h2 className="text-[16px] font-bold text-ink">{g.area}</h2>
            <EmpresaChip empresa={g.empresa} className="text-[13px]" />
            {estado === "pendiente" && g.filas.length > 1 && (
              <button type="button" disabled={pendiente} onClick={() => revisar(g.clave, g.filas, "validado")} className={`${btnSm.secondary} ml-auto`}>
                <CheckCheck className="h-4 w-4" /> Aceptar los {g.filas.length}
              </button>
            )}
          </div>
          {error?.clave === g.clave && (
            <p role="alert" className="border-b border-line-2 bg-bad-50 px-5 py-2.5 text-[13px] text-bad">
              {error.texto}
            </p>
          )}
          <ul className="divide-y divide-line-2">
            {g.filas.map((f) => (
              <li key={f.id} className="px-5 py-3.5">
                <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
                  <div className="min-w-0 flex-1 basis-[260px]">
                    <p className="text-[13px] text-ink-2">
                      <span className="tabular">{f.fecha}</span> · {f.indicador}
                    </p>
                    <p className="mt-0.5 text-[14px] font-semibold tabular text-ink [overflow-wrap:anywhere]">{f.dato || "Sin detalle"}</p>
                    <p className="mt-0.5 text-[12px] text-muted">Registrado por {f.registro}</p>
                    {f.evidencia && <div className="mt-1">{f.evidencia}</div>}
                    {f.motivo && (
                      <p className="mt-1.5 text-[13px] text-bad">
                        <span className="font-semibold">Observación:</span> {f.motivo}
                      </p>
                    )}
                    {f.revisado && <p className="mt-0.5 text-[12px] text-muted">Revisado por {f.revisado}</p>}
                  </div>
                  {observando !== f.id && (
                    <div className="flex flex-wrap gap-2">
                      {estado !== "validado" && (
                        <button type="button" disabled={pendiente} onClick={() => revisar(g.clave, [f], "validado")} className={btnSm.ok} aria-label={`Aceptar ${f.indicador} del ${f.fecha}`}>
                          <CheckCircle2 className="h-4 w-4" /> Aceptar
                        </button>
                      )}
                      {estado !== "observado" && (
                        <button
                          type="button"
                          disabled={pendiente}
                          onClick={() => {
                            setMotivo("");
                            setError(null);
                            setObservando(f.id);
                          }}
                          className={btnSm.secondary}
                          aria-label={`Observar ${f.indicador} del ${f.fecha}`}
                        >
                          <MessageSquareWarning className="h-4 w-4" /> Observar
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {observando === f.id && (
                  <form
                    className="mt-3 max-w-[640px]"
                    onSubmit={(e) => {
                      e.preventDefault();
                      revisar(g.clave, [f], "observado");
                    }}
                  >
                    <label htmlFor={`motivo-${f.id}`} className={labelCls}>
                      ¿Qué debe corregir el área?
                    </label>
                    <textarea id={`motivo-${f.id}`} autoFocus required maxLength={600} rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={textareaCls} placeholder="Ej.: falta la boleta de la venta" />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="submit" disabled={pendiente || !motivo.trim()} className={btn.primary}>
                        {pendiente ? "Enviando…" : "Enviar observación"}
                      </button>
                      <button type="button" onClick={() => setObservando(null)} className={btn.ghost}>
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
