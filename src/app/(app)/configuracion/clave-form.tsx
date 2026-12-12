"use client";

import { useState, useTransition } from "react";
import { Eye, EyeOff, KeyRound, LoaderCircle } from "lucide-react";
import { REGLA_CLAVE, errorClave } from "@/lib/clave";
import { cambiarMiClave } from "./actions";

const VACIO = { actual: "", nueva: "", repetir: "" };
const CAMPOS = [
  { k: "actual", label: "Contraseña actual", auto: "current-password" },
  { k: "nueva", label: "Contraseña nueva", auto: "new-password" },
  { k: "repetir", label: "Repite la contraseña nueva", auto: "new-password" },
] as const;

/** Cada usuario cambia su propia contraseña: pide la actual. */
export function ClaveForm() {
  const [f, setF] = useState(VACIO);
  const [ver, setVer] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pendiente, start] = useTransition();

  return (
    <form
      className="space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        const local = errorClave(f.nueva) ?? (f.nueva !== f.repetir ? "Las contraseñas nuevas no coinciden." : null);
        if (local) return setMsg({ ok: false, t: local });
        start(async () => {
          try {
            const r = await cambiarMiClave(f);
            if (r.ok) setF(VACIO);
            setMsg({ ok: r.ok, t: r.ok ? "Contraseña cambiada. Úsala la próxima vez que ingreses." : (r.error ?? "No se pudo cambiar la contraseña.") });
          } catch {
            setMsg({ ok: false, t: "No hay conexión. Inténtalo de nuevo." });
          }
        });
      }}
    >
      {CAMPOS.map((c) => (
        <div key={c.k}>
          <label htmlFor={`clave-${c.k}`} className="label">
            {c.label}
          </label>
          <input
            id={`clave-${c.k}`}
            type={ver ? "text" : "password"}
            autoComplete={c.auto}
            autoCapitalize="none"
            spellCheck={false}
            required
            className="field"
            value={f[c.k]}
            onChange={(e) => {
              setF((x) => ({ ...x, [c.k]: e.target.value }));
              setMsg(null);
            }}
          />
          {c.k === "nueva" && <p className="mt-1.5 text-[12px] text-subtle">{REGLA_CLAVE}</p>}
        </div>
      ))}

      <button type="button" onClick={() => setVer((v) => !v)} className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brand-texto hover:underline">
        {ver ? <EyeOff className="size-4" /> : <Eye className="size-4" />} {ver ? "Ocultar" : "Mostrar"} contraseñas
      </button>

      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "rounded-md border border-ok/25 bg-ok/5 px-3 py-2 text-[13px] text-ok" : "rounded-md border border-bad/25 bg-bad/5 px-3 py-2 text-[13px] text-bad"}>
          {msg.t}
        </p>
      )}

      <button type="submit" className="btn-primary w-full" disabled={pendiente}>
        {pendiente ? <LoaderCircle className="size-4 animate-spin" /> : <KeyRound className="size-4" />} Cambiar contraseña
      </button>
    </form>
  );
}
