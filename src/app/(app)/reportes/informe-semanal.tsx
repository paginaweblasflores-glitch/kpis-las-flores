import { CalendarClock, Download, FileText } from "lucide-react";
import { Panel } from "@/components/gc/ui";
import { fecha, hoyISO } from "@/lib/gc";
import { periodoTexto } from "@/lib/inocuidad/core";
import { PRIMER_SABADO, domingoInicial, sabadoDe, sabadosCerrados } from "@/lib/inocuidad/semana-informe";
import type { Empresa } from "@/lib/types";

const VISIBLES = 8;

/** Informe semanal de Inocuidad para Administración: el de esta semana y el historial. */
export function InformeSemanal({ empresa }: { empresa: Empresa }) {
  const hoy = hoyISO();
  const actual = sabadoDe(hoy);
  const historial = sabadosCerrados(hoy);
  const url = (s: string) => `/informes/inocuidad?negocio=${empresa.slug}&semana=${s}`;
  const fila = (s: string) => (
    <li key={s} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-2.5">
      <FileText className="size-4 shrink-0 text-subtle" aria-hidden />
      <span className="tabular min-w-[180px] flex-1 text-[13.5px]">Semana del {periodoTexto(domingoInicial(s), s)}</span>
      <a href={url(s)} download className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line-strong bg-card px-2.5 text-[12.5px] font-medium hover:border-brand-500 hover:text-brand-texto">
        <Download className="size-3.5" /> PDF
      </a>
    </li>
  );
  return (
    <div id="informe" className="mb-5 scroll-mt-20">
      <Panel titulo="Informe semanal de Inocuidad para Administración">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-5 py-4">
          <div className="min-w-[220px] flex-1">
            <p className="text-[14px] font-semibold">Semana del {periodoTexto(domingoInicial(actual), actual)}</p>
            <p className="mt-0.5 text-[12.5px] text-muted">{hoy === actual ? "Hoy es sábado: descárgalo y entrégalo. Esta noche queda guardado en el historial." : `En curso. Se guarda solo el sábado ${fecha(actual)} al terminar el día.`}</p>
          </div>
          <a href={url(actual)} download className="btn-primary">
            <Download className="size-4" /> Descargar PDF
          </a>
        </div>
        <p className="border-b border-line bg-card-2/50 px-5 py-2 text-[12px] font-medium text-muted">Historial</p>
        {historial.length ? (
          <>
            <ul className="divide-y divide-line">{historial.slice(0, VISIBLES).map(fila)}</ul>
            {historial.length > VISIBLES && (
              <details className="border-t border-line">
                <summary className="cursor-pointer px-5 py-2.5 text-[13px] font-medium text-brand-texto">Ver {historial.length - VISIBLES} semanas anteriores</summary>
                <ul className="divide-y divide-line border-t border-line">{historial.slice(VISIBLES).map(fila)}</ul>
              </details>
            )}
          </>
        ) : (
          <p className="flex items-center gap-2 px-5 py-4 text-[13px] text-muted">
            <CalendarClock className="size-4 text-subtle" aria-hidden /> El primero se guarda el sábado {fecha(PRIMER_SABADO)}.
          </p>
        )}
      </Panel>
    </div>
  );
}
