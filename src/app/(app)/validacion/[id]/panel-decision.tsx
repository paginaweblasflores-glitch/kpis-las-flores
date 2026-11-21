"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, MessageSquareWarning, RotateCcw } from "lucide-react";
import { btn, textareaCls } from "@/components/ui";
import { decidirRegistro, type DecisionValidacion } from "../actions";
import type { EstadoRegistro } from "@/lib/types";

export function PanelDecision({ registroId, estado }: { registroId: string; estado: EstadoRegistro }) {
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  const router = useRouter();

  const decidir = (d: DecisionValidacion) => {
    setError(null);
    start(async () => {
      const r = await decidirRegistro(registroId, d, motivo);
      if (!r.ok) setError(r.error ?? "Error");
      else {
        setOk(d === "validar" ? "Cierre validado." : d === "observar" ? "Registro devuelto al área." : "Registro reabierto.");
        setMotivo("");
        router.refresh();
      }
    });
  };

  if (estado !== "enviado" && estado !== "validado") return ok ? <p className="mt-4 text-[13px] font-semibold text-ok">{ok}</p> : null;

  return (
    <div className="mt-4 border-t border-line-2 pt-4">
      <label htmlFor="motivo" className="mb-1 block text-[12.5px] font-semibold text-ink">
        {estado === "enviado" ? "Observación (obligatoria para observar)" : "Motivo de reapertura"}
      </label>
      <textarea
        id="motivo"
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        rows={3}
        className={textareaCls}
        placeholder={estado === "enviado" ? "Ej.: adjuntar evidencia del CRM" : "Ej.: corrección del importe de ventas"}
      />
      {error && <p className="mt-2 text-[12.5px] text-bad">{error}</p>}
      {ok && <p className="mt-2 text-[12.5px] font-semibold text-ok">{ok}</p>}
      <div className="mt-3 flex flex-col gap-2">
        {estado === "enviado" ? (
          <>
            <button onClick={() => decidir("validar")} disabled={pendiente} className={btn.ok}>
              <CheckCircle2 className="h-4 w-4" /> Validar cierre
            </button>
            <button onClick={() => decidir("observar")} disabled={pendiente} className={btn.secondary}>
              <MessageSquareWarning className="h-4 w-4" /> Observar y devolver
            </button>
          </>
        ) : (
          <button onClick={() => decidir("reabrir")} disabled={pendiente} className={btn.secondary}>
            <RotateCcw className="h-4 w-4" /> Reabrir para corrección
          </button>
        )}
      </div>
    </div>
  );
}
