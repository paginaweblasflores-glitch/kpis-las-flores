import Image from "next/image";
import type { Metadata } from "next";
import { connection } from "next/server";
import { db, supabaseConfigurado } from "@/lib/supabase";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

async function usuarios() {
  if (!supabaseConfigurado()) return { lista: [], error: "Configura las credenciales de Supabase en el archivo .env para continuar." };
  const { data, error } = await db().from("usuarios").select("id, usuario").eq("activo", true).order("usuario");
  if (error) return { lista: [], error: "No se pudo conectar con la base de datos. Verifica que ejecutaste los scripts de la carpeta database." };
  return { lista: data as { id: string; usuario: string }[], error: null };
}

export default async function LoginPage() {
  await connection(); // la lista de usuarios se lee en cada solicitud
  const { lista, error } = await usuarios();
  const anio = new Date().getFullYear();

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-side px-4 py-10">
      {/* Fondo corporativo */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_60%_at_50%_45%,rgb(46_94_78/0.5),transparent_70%)]" />
      <div className="pointer-events-none absolute inset-3 rounded-[28px] border border-gold/30 sm:inset-5" />
      <div className="pointer-events-none absolute inset-5 rounded-[24px] border border-gold/15 sm:inset-7" />

      <div className="relative w-full max-w-[400px] overflow-hidden rounded-[24px] bg-white px-8 pb-7 pt-9 shadow-[0_30px_80px_-20px_rgb(8_18_15/0.7)]">
        <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gold" />
        <div className="flex flex-col items-center text-center">
          <Image src="/logos/corporacion.png" alt="Corporación Las Flores" width={92} height={92} priority className="h-[92px] w-[92px] object-contain" />
          <h1 className="mt-4 text-[26px] font-bold tracking-[-0.02em] text-ink">KPIs Las Flores</h1>
          <p className="mt-1 text-[13.5px] text-ink-2">Sistema de reporte mensual · Corporación Las Flores</p>
        </div>

        <LoginForm usuarios={lista} errorConexion={error} />

        <div className="mt-7 flex items-center justify-center gap-5 border-t border-line-2 pt-5">
          <Image src="/logos/las-flores-black.png" alt="Restaurante Las Flores" width={86} height={30} className="h-[26px] w-auto object-contain opacity-80" />
          <span className="h-5 w-px bg-line" />
          <Image src="/logos/umaru-color.png" alt="Hotel Umaru" width={40} height={32} className="h-[30px] w-auto object-contain opacity-90" />
          <span className="h-5 w-px bg-line" />
          <Image src="/logos/mamina-color.png" alt="Restobar Mamina" width={70} height={34} className="h-[28px] w-auto object-contain opacity-90" />
        </div>
        <p className="mt-4 text-center text-[12px] text-muted">Corporación Las Flores S.A.C. · Huamanga, Ayacucho © {anio}</p>
      </div>
    </main>
  );
}
