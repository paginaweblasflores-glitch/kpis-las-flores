import Link from "next/link";
import { Check, RotateCcw, X } from "lucide-react";
import { Estado } from "@/components/gc/ui";
import { BotonFila } from "@/components/gc/form-accion";
import type { EstadoActividad } from "@/lib/inocuidad/cronograma";
import { cn, fecha } from "@/lib/gc";
import { marcarActividad } from "../acciones-inocuidad";

export type Evento = {
  clave: string;
  fecha: string;
  nombre: string;
  detalle: string;
  hora: string | null;
  estado: EstadoActividad;
  /** Actividad programada: se marca aquí */
  actividad?: string;
  /** Dónde se hace: inspección, vencimientos, uniformes o el informe semanal */
  href?: string;
  vence?: boolean;
};

export function ListaEventos({ items, escribir, hoy, mostrarFecha }: { items: Evento[]; escribir: boolean; hoy: string; mostrarFecha?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((e) => (
        <li key={e.clave} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
          <span className="tabular w-20 shrink-0 text-[12.5px] text-subtle">{mostrarFecha ? fecha(e.fecha) : (e.hora ?? "—")}</span>
          <div className="min-w-[150px] flex-1">
            {e.href ? (
              <Link href={e.href} className="text-[13.5px] hover:text-brand-texto hover:underline">
                {e.nombre}
              </Link>
            ) : (
              <p className="text-[13.5px]">{e.nombre}</p>
            )}
            <p className="text-[12px] text-subtle">{e.detalle}</p>
          </div>
          {e.vence ? (
            <span className={cn("inline-flex h-6 items-center rounded-md px-2 text-[12px] font-medium", e.fecha < hoy ? "bg-bad/10 text-bad" : "bg-warn/10 text-warn")}>{e.fecha < hoy ? "Vencido" : "Por renovar"}</span>
          ) : (
            <Estado valor={e.estado} />
          )}
          {escribir && e.actividad && e.estado === "pendiente" && e.fecha <= hoy && (
            <>
              <BotonFila action={marcarActividad} campos={{ id: e.actividad, fecha: e.fecha, valor: "cumplida" }} className="border border-ok/30 bg-ok/5 text-ok hover:bg-ok/10">
                <Check className="size-3.5" />
                Cumplida
              </BotonFila>
              <BotonFila action={marcarActividad} campos={{ id: e.actividad, fecha: e.fecha, valor: "no_cumplida" }} title="Marcar como no cumplida" className="w-7 justify-center px-0 text-subtle hover:bg-bad/5 hover:text-bad">
                <X className="size-3.5" />
              </BotonFila>
            </>
          )}
          {escribir && e.actividad && e.estado !== "pendiente" && (
            <BotonFila action={marcarActividad} campos={{ id: e.actividad, fecha: e.fecha, valor: "pendiente" }} title="Volver a pendiente" className="w-7 justify-center px-0 text-subtle hover:bg-card-2 hover:text-ink">
              <RotateCcw className="size-3.5" />
            </BotonFila>
          )}
        </li>
      ))}
    </ul>
  );
}
