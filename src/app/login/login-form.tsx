"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, LogIn, AlertCircle } from "lucide-react";
import { Desplegable } from "@/components/desplegable";
import { iniciarSesion, type EstadoLogin } from "./actions";

export function LoginForm({ usuarios, errorConexion }: { usuarios: { id: string; usuario: string }[]; errorConexion: string | null }) {
  const [estado, accion, cargando] = useActionState<EstadoLogin, FormData>(iniciarSesion, {});
  const [ver, setVer] = useState(false);
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const passRef = useRef<HTMLInputElement>(null);

  // Si falla, se conservan usuario y contraseña; el cursor vuelve a la contraseña para corregirla
  useEffect(() => {
    if (estado.error) passRef.current?.focus();
  }, [estado]);

  return (
    <form
      // Envío manual (no `action`): React no limpia el formulario si el ingreso falla
      onSubmit={(e) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        startTransition(() => accion(datos));
      }}
      className="mt-6 space-y-4 [@media(max-height:640px)]:mt-4 [@media(max-height:640px)]:space-y-3">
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
        <Desplegable
          id="usuario"
          name="usuario"
          value={usuario}
          onChange={setUsuario}
          placeholder="Selecciona tu usuario…"
          opciones={usuarios.map((u) => ({ value: u.id, label: u.usuario }))}
        />
      </div>

      <div>
        <label htmlFor="password" className="mb-1.5 block text-[13px] font-semibold text-ink">
          Contraseña <span className="text-brand">*</span>
        </label>
        <div className="relative">
          <input
            ref={passRef}
            id="password"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
