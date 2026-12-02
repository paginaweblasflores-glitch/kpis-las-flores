import Image from "next/image";
import type { Metadata } from "next";
import { connection } from "next/server";
import { db, supabaseConfigurado } from "@/lib/supabase";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

/** Orden de la lista: por importancia, con Sistemas al final. */
const ORDEN = ["gerencia", "administracion", "ventas", "marketing", "logistica", "inocuidad", "contabilidad", "produccion", "chef", "sistemas"];

async function usuarios() {
  if (!supabaseConfigurado()) return { lista: [], error: "Configura las credenciales de Supabase en el archivo .env para continuar." };
  const { data, error } = await db().from("usuarios").select("id, usuario, rol, areas(slug)").eq("activo", true).order("usuario");
  if (error) return { lista: [], error: "No se pudo conectar con la base de datos. Verifica que ejecutaste los scripts de la carpeta database." };
  const filas = data as unknown as { id: string; usuario: string; rol: string; areas: { slug: string } | null }[];
  const lugar = (f: (typeof filas)[number]) => {
    const i = ORDEN.indexOf(f.rol === "area" ? (f.areas?.slug ?? "") : f.rol);
    return i < 0 ? ORDEN.length - 1.5 : i; // un área nueva queda antes de Sistemas
  };
  return { lista: filas.sort((a, b) => lugar(a) - lugar(b)).map(({ id, usuario }) => ({ id, usuario })), error: null };
}

export default async function LoginPage() {
  await connection(); // la lista de usuarios se lee en cada solicitud
  const { lista, error } = await usuarios();
  const anio = new Date().getFullYear();

  return (
    <main className="relative flex h-dvh items-center justify-center overflow-hidden bg-side px-4 py-4">
      {/* Fondo corporativo */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_60%_at_50%_45%,rgb(46_94_78/0.5),transparent_70%)]" />

      <div className="relative max-h-full w-full max-w-[400px] overflow-hidden rounded-[24px] bg-white px-8 pb-6 pt-8 shadow-[0_30px_80px_-20px_rgb(8_18_15/0.7)] [@media(max-height:640px)]:pb-5 [@media(max-height:640px)]:pt-6">
        <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gold" />
        <div className="flex flex-col items-center text-center">
          <Image src="/logos/corporacion.png" alt="Corporación Las Flores" width={92} height={92} priority className="h-20 w-20 object-contain [@media(max-height:640px)]:h-14 [@media(max-height:640px)]:w-14" />
          <h1 className="mt-3 text-[26px] font-bold tracking-[-0.02em] text-ink [@media(max-height:640px)]:mt-2 [@media(max-height:640px)]:text-[22px]">KPIs Las Flores</h1>
        </div>

        <LoginForm usuarios={lista} errorConexion={error} />

        <p className="mt-6 border-t border-line-2 pt-4 text-center text-[12px] text-muted [@media(max-height:640px)]:mt-4 [@media(max-height:640px)]:pt-3">Corporación Las Flores S.A.C. · Huamanga, Ayacucho © {anio}</p>
      </div>
    </main>
  );
}
