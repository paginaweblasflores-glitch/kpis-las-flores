import { ClipboardCheck, Download, FileText } from "lucide-react";
import { Panel } from "@/components/gc/ui";
import { fecha, hoyISO } from "@/lib/gc";
import { periodoTexto } from "@/lib/inocuidad/core";
import { CAMPOS_HOJA, type HojaInforme } from "@/lib/inocuidad/informe";
import { informeCerrado, sabadoDe } from "@/lib/inocuidad/semana-informe";
import { db } from "@/lib/supabase";
import type { Empresa } from "@/lib/types";

const VISIBLES = 8;
const periodo = (h: HojaInforme) => periodoTexto(h.desde ?? h.semana_inicio, h.fecha_inspeccion);
const url = (h: HojaInforme) => `/informes/inocuidad?inspeccion=${h.id}`;

/** Resumen semanal de Inocuidad para Administración: uno por inspección, con el periodo de su hoja. */
export async function InformeSemanal({ empresa }: { empresa: Empresa }) {
  const hoy = hoyISO();
  const { data, error } = await db().from("inocuidad_inspeccion").select(CAMPOS_HOJA).eq("empresa_id", empresa.id).order("fecha_inspeccion", { ascending: false }).limit(200);
  const [actual, ...historial] = (data ?? []) as HojaInforme[];
  const nota = (h: HojaInforme) =>
    !h.completa
      ? "La hoja aún no está completa: el resumen sale con lo avanzado."
      : informeCerrado(h, hoy)
        ? "Guardado en el historial."
        : `Entrega: sábado ${fecha(sabadoDe(h.fecha_inspeccion))}. Esa noche queda guardado.`;
  const fila = (h: HojaInforme) => (
    <li key={h.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-2.5">
      <FileText className="size-4 shrink-0 text-subtle" aria-hidden />
      <span className="tabular min-w-[180px] flex-1 text-[13.5px]">
        Inspección del {periodo(h)}
        {!h.completa && <span className="ml-2 rounded-md bg-warn/10 px-1.5 py-0.5 text-[11.5px] font-medium text-warn">Sin completar</span>}
      </span>
      <a href={url(h)} download className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-card px-2.5 text-[12.5px] font-medium hover:border-brand-500 hover:text-brand-texto">
        <Download className="size-3.5" /> PDF
      </a>
    </li>
  );
  return (
    <div id="informe" className="mb-5 scroll-mt-20">
      <Panel titulo="Resumen semanal de Inocuidad para Administración">
        {error ? (
          <p className="px-5 py-4 text-[13px] text-bad">No se pudieron leer las inspecciones. Recarga la página.</p>
        ) : !actual ? (
          <p className="flex items-center gap-2 px-5 py-4 text-[13px] text-muted">
            <ClipboardCheck className="size-4 text-subtle" aria-hidden /> Sale de la inspección semanal. {empresa.nombre} aún no tiene ninguna.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
              <div className="min-w-[220px] flex-1">
                <p className="text-[14px] font-semibold">Inspección del {periodo(actual)}</p>
                <p className="mt-0.5 text-[12.5px] text-muted">{nota(actual)}</p>
              </div>
              <a href={url(actual)} download className="btn-primary">
                <Download className="size-4" /> Descargar PDF
              </a>
            </div>
            <p className="border-y border-line bg-card-2/50 px-5 py-2 text-[12px] font-medium text-muted">Historial</p>
            {historial.length ? (
              <ul className="divide-y divide-line">{historial.slice(0, VISIBLES).map(fila)}</ul>
            ) : (
              <p className="px-5 py-3.5 text-[13px] text-muted">Aquí quedan los resúmenes de las inspecciones anteriores.</p>
            )}
            {historial.length > VISIBLES && (
              <details className="border-t border-line">
                <summary className="cursor-pointer px-5 py-2.5 text-[13px] font-medium text-brand-texto">Ver {historial.length - VISIBLES} anteriores</summary>
                <ul className="divide-y divide-line border-t border-line">{historial.slice(VISIBLES).map(fila)}</ul>
              </details>
            )}
          </>
        )}
      </Panel>
    </div>
  );
}
