import Image from "next/image";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import { db, supabaseConfigurado } from "@/lib/supabase";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

/** Orden de la lista: por importancia, con Sistemas al final. */
const ORDEN = ["gerencia", "administracion", "ventas", "marketing", "logistica", "inocuidad", "contabilidad", "produccion", "chef", "maitre", "sistemas"];

/** La lista casi no cambia: 5 minutos en caché; al crear o editar un usuario se actualiza al instante. */
const filasUsuarios = unstable_cache(
  async () => {
    const { data, error } = await db().from("usuarios").select("id, usuario, rol, areas(slug)").eq("activo", true).order("usuario");
    if (error) throw new Error(error.message);
    return data as unknown as { id: string; usuario: string; rol: string; areas: { slug: string } | null }[];
  },
  ["usuarios-login-v1"],
  { revalidate: 300, tags: ["usuarios-login"] },
);

async function usuarios() {
  if (!supabaseConfigurado()) return { lista: [], error: "Configura las credenciales de Supabase en el archivo .env para continuar." };
  const filas = await filasUsuarios().catch(() => null);
  if (!filas) return { lista: [], error: "No se pudo conectar con la base de datos. Verifica que ejecutaste los scripts de la carpeta database." };
  const lugar = (f: (typeof filas)[number]) => {
    const i = ORDEN.indexOf(f.rol === "area" ? (f.areas?.slug ?? "") : f.rol);
    return i < 0 ? ORDEN.length - 1.5 : i; // un área nueva queda antes de Sistemas
  };
  return { lista: filas.sort((a, b) => lugar(a) - lugar(b)).map(({ id, usuario }) => ({ id, usuario })), error: null };
}

export default async function LoginPage() {
  await connection(); // se arma en cada solicitud: así el servidor ya está despierto al iniciar sesión
  const { lista, error } = await usuarios();
  const anio = new Date().getFullYear();

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-void px-4 py-10">
      <section className="relative w-full max-w-[400px] overflow-hidden rounded-md border border-white/10 bg-card shadow-[0_24px_60px_-20px_rgb(0_0_0/0.55)]">
        {/* Cabecera grafito */}
        <div className="zona-oscura relative border-b border-line bg-void px-8 pt-8 pb-6 text-center">
          <div className="mx-auto mb-4 grid size-[64px] place-items-center rounded-md bg-white">
            <Image src="/logos/corporacion-circle.png" alt="Corporación Las Flores" width={54} height={54} priority />
          </div>
          <h1 className="text-[22px] font-semibold tracking-[-0.01em]">Gestión Corporativa</h1>
          <p className="mt-1 text-[13.5px] text-muted">Selecciona tu usuario e ingresa tu contraseña.</p>
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-brand-400" />
        </div>

        {/* Cuerpo claro */}
        <div className="px-8 pt-7 pb-6">
          <LoginForm usuarios={lista} errorConexion={error} />
          <p className="mt-6 text-center text-xs text-subtle">Corporación Las Flores · Las Flores · Umaru · Mamina · © {anio}</p>
        </div>
      </section>
    </main>
  );
}
