"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff, LogIn, AlertCircle, ChevronDown } from "lucide-react";
import { iniciarSesion, type EstadoLogin } from "./actions";

export function LoginForm({ usuarios, errorConexion }: { usuarios: { id: string; usuario: string }[]; errorConexion: string | null }) {
  const [estado, accion, cargando] = useActionState<EstadoLogin, FormData>(iniciarSesion, {});
  const [ver, setVer] = useState(false);

  return (
    <form action={accion} className="mt-7 space-y-4">
      {(errorConexion || estado.error) && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-bad/20 bg-bad-50 px-3 py-2.5 text-[13px] text-bad">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorConexion ?? estado.error}</span>
        </div>
      )}

      <div>
        <label htmlFor="usuario" className="mb-1.5 block text-[13px] font-semibold text-ink">
          Usuario <span className="text-brand">*</span>
        </label>
        <div className="relative">
          <select
            id="usuario"
            name="usuario"
            required
            defaultValue=""
            className="h-11 w-full appearance-none rounded-xl border border-field-line bg-white pl-3.5 pr-10 text-[14px] text-ink outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/10 invalid:text-muted"
          >
            <option value="" disabled>
              Selecciona tu usuario…
            </option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id} className="text-ink">
                {u.usuario}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        </div>
      </div>

      <div>
        <label htmlFor="password" className="mb-1.5 block text-[13px] font-semibold text-ink">
          Contraseña <span className="text-brand">*</span>
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={ver ? "text" : "password"}
            required
            autoComplete="current-password"
            placeholder="Ingresa tu contraseña"
            className="h-11 w-full rounded-xl border border-field-line bg-white pl-3.5 pr-11 text-[14px] text-ink outline-none transition placeholder:text-muted focus:border-brand focus:ring-4 focus:ring-brand/10"
          />
          <button
            type="button"
            onClick={() => setVer((v) => !v)}
            aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink-2 hover:bg-line-2"
          >
            {ver ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={cargando || !!errorConexion}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[14.5px] font-semibold text-white shadow-sm transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <LogIn className="h-4 w-4" />
        {cargando ? "Ingresando…" : "Ingresar"}
      </button>
    </form>
  );
}
