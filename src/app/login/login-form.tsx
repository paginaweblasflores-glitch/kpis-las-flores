"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { AlertCircle, CircleUserRound, Eye, EyeOff, LoaderCircle, LockKeyhole, LogIn } from "lucide-react";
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
      className="space-y-4">
      {(errorConexion || estado.error) && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-bad/25 bg-bad/5 px-3 py-2 text-[13px] text-bad">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorConexion ?? estado.error}</span>
        </div>
      )}

      <div>
        <label htmlFor="usuario" className="label-login">
          <CircleUserRound className="size-3.5" /> Usuario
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
        <label htmlFor="password" className="label-login">
          <LockKeyhole className="size-3.5" /> Contraseña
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
            className="field h-12 pr-11"
          />
          <button
            type="button"
            onClick={() => setVer((v) => !v)}
            aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}
            className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted hover:text-ink"
          >
            {ver ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={cargando || !!errorConexion}
        className="btn-primary h-11 w-full text-[14px]"
      >
        {cargando ? <LoaderCircle className="size-4 animate-spin" /> : <LogIn className="size-4" />}
        Iniciar sesión
      </button>
    </form>
  );
}
