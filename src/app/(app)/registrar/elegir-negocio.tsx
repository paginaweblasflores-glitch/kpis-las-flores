"use client";

import { recordarEmpresa } from "@/lib/empresa-cliente";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useTransition } from "react";
import { ArrowRight } from "lucide-react";
import { cambiarEmpresa } from "../actions";
import { iniciarCarga, terminarCarga } from "@/components/barra-carga";
import { Card, EstadoBadge } from "@/components/ui";
import type { EstadoRegistro } from "@/lib/types";

/**
 * Solo aparece si no hay un negocio válido elegido en el menú: para registrar se
 * necesita un negocio. La elección cambia el negocio activo del menú (un solo control).
 */
export function ElegirNegocio({
  empresas,
  periodo,
}: {
  empresas: { slug: string; nombre: string; icono: string | null; color: string; estado: EstadoRegistro | null }[];
  /** Registro mensual: muestra el periodo y su estado. Registro diario: no aplica. */
  periodo?: string;
}) {
  const [pendiente, start] = useTransition();
  const router = useRouter();
  // Al elegir, esta pantalla se reemplaza por el formulario: ahí termina la carga
  useEffect(() => () => void terminarCarga(), []);

  return (
    <Card className="p-6 sm:p-8">
      <h2 className="text-[20px] font-semibold text-ink">¿Para qué negocio vas a registrar?</h2>
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {empresas.map((e) => (
          <button
            key={e.slug}
            disabled={pendiente}
            onClick={() =>
              start(async () => {
                recordarEmpresa(e.slug);
                iniciarCarga();
                await cambiarEmpresa(e.slug);
                router.refresh();
              })
            }
            className="group flex flex-col items-start gap-4 rounded-2xl border-[1.5px] border-line bg-white p-5 text-left transition hover:-translate-y-0.5 hover:border-brand hover:shadow-raise disabled:opacity-60"
          >
            <span className="grid h-14 w-14 place-items-center rounded-xl border border-line bg-white">
              {e.icono && <Image src={e.icono} alt="" width={48} height={48} className="h-11 w-11 object-contain" />}
            </span>
            <span className="w-full">
              <span className="block text-[16px] font-semibold text-ink">{e.nombre}</span>
              <span className="mt-2 flex items-center justify-between gap-2 text-[12.5px] text-muted">
                <span className="inline-flex items-center gap-2">
                  {periodo && (
                    <>
                      {periodo} <EstadoBadge estado={e.estado} />
                    </>
                  )}
                </span>
                <ArrowRight className="h-4 w-4 text-brand transition group-hover:translate-x-0.5" />
              </span>
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}
