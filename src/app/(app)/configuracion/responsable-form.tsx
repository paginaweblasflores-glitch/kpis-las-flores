"use client";

import { useState, useTransition } from "react";
import { Check, UserCheck } from "lucide-react";
import { Card, btn, inputCls, labelCls } from "@/components/ui";
import { guardarResponsable } from "../registrar/actions";

const normal = (s: string) => s.trim().replace(/\s+/g, " ");

/** Persona designada para registrar los datos del área. Se define una sola vez. */
export function ResponsableForm({ inicial, area }: { inicial: string; area: string }) {
  const [nombre, setNombre] = useState(inicial);
  const [guardado, setGuardado] = useState(normal(inicial));
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pendiente, start] = useTransition();
  const cambio = normal(nombre) !== guardado;

  return (
    <Card className="max-w-[560px] p-5 sm:p-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await guardarResponsable(nombre);
            setMsg({ ok: r.ok, t: r.ok ? "Guardado" : r.error ?? "No se pudo guardar." });
            if (r.ok) setGuardado(normal(nombre));
          });
        }}
      >
        <label htmlFor="responsable" className={labelCls}>
          Responsable de {area}
        </label>
        <input
          id="responsable"
          className={inputCls}
          value={nombre}
          placeholder="Nombre y apellido"
          autoComplete="name"
          onChange={(e) => {
            setNombre(e.target.value);
            setMsg(null);
          }}
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" className={btn.primary} disabled={pendiente || !cambio || normal(nombre).length < 3}>
            <UserCheck className="h-4 w-4" /> {pendiente ? "Guardando…" : "Guardar"}
          </button>
          {msg && (
            <span role="status" className={msg.ok ? "inline-flex items-center gap-1 text-[13.5px] font-semibold text-ok" : "text-[13.5px] text-bad"}>
              {msg.ok && <Check className="h-4 w-4" />} {msg.t}
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}
