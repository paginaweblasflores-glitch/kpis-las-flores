import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardCheck, Download, PencilLine, Plus } from "lucide-react";
import { db } from "@/lib/supabase";
import { SLUG, contextoInocuidad, puntosChecklist } from "@/lib/inocuidad/servidor";
import { consolidar, cumplimiento, domingoDe, lunesDe, type Hallazgo, type Respuestas } from "@/lib/inocuidad/core";
import { PageHeader, Panel, Vacio } from "@/components/gc/ui";
import { fecha } from "@/lib/gc";

export const metadata = { title: "Inspección semanal" };

type Fila = {
  id: string;
  semana_inicio: string;
  fecha_inspeccion: string;
  inspector: string | null;
  completa: boolean;
  respuestas: Respuestas;
  hallazgos: Pick<Hallazgo, "estado" | "zonas">[];
};

/** «30/11 al 06/12/2026» */
const semanaTexto = (lunes: string) => `${fecha(lunes).slice(0, 5)} al ${fecha(domingoDe(lunes))}`;

export default async function Inspecciones({ params }: { params: Promise<{ slug: string }> }) {
  if ((await params).slug !== SLUG) notFound();
  const ctx = await contextoInocuidad();
  const lunes = lunesDe(ctx.hoy);

  const [{ data, error }, puntos] = await Promise.all([
    db()
      .from("inocuidad_inspeccion")
      .select("id, semana_inicio, fecha_inspeccion, inspector, completa, respuestas, hallazgos:inocuidad_hallazgo(estado, zonas)")
      .eq("empresa_id", ctx.empresa.id)
      .order("semana_inicio", { ascending: false })
      .limit(60),
    puntosChecklist().catch(() => []),
  ]);
  const filas = (data ?? []) as unknown as Fila[];
  const deEstaSemana = filas.find((f) => f.semana_inicio === lunes);
  const base = `/areas/${SLUG}/inspeccion`;

  return (
    <>
      <PageHeader titulo="Inspección semanal" subtitulo={`Checklist consolidado de Cocina, Azafate y Karaoke / barra en ${ctx.empresa.nombre}. Al completarla, sus indicadores se llenan solos.`}>
        {ctx.escribir &&
          (deEstaSemana ? (
            <Link href={`${base}/${deEstaSemana.id}`} className="btn-primary">
              <PencilLine className="size-4" />
              Continuar la de esta semana
            </Link>
          ) : (
            <Link href={`${base}/nueva`} className="btn-primary">
              <Plus className="size-4" />
              Llenar la de esta semana
            </Link>
          ))}
      </PageHeader>

      {error ? (
        <Panel titulo="Hojas por semana">
          <Vacio icono={ClipboardCheck} titulo="Falta preparar la base de datos" texto="Ejecuta database/22_inocuidad_inspeccion.sql en el SQL Editor de Supabase y vuelve a abrir esta página." />
        </Panel>
      ) : (
        <Panel titulo="Hojas por semana" cuenta={filas.length}>
          {filas.length ? (
            <div className="overflow-x-auto">
              <table className="tabla min-w-[820px]">
                <thead>
                  <tr>
                    <th className="th">Semana</th>
                    <th className="th">Inspección</th>
                    <th className="th">Inspector</th>
                    <th className="th text-right">Cumplimiento</th>
                    <th className="th text-right">NC</th>
                    <th className="th text-right">Hallazgos cerrados</th>
                    <th className="th">Estado</th>
                    <th className="th">
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((f) => {
                    const c = consolidar(puntos, f.respuestas ?? {}, f.hallazgos as Hallazgo[]);
                    return (
                      <tr key={f.id}>
                        <td className="td tabular font-medium whitespace-nowrap">
                          <Link href={`${base}/${f.id}`} className="hover:text-brand-texto">
                            {semanaTexto(f.semana_inicio)}
                          </Link>
                          {f.semana_inicio === lunes && <span className="ml-2 rounded-md bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-texto">Esta semana</span>}
                        </td>
                        <td className="td tabular whitespace-nowrap text-muted">{fecha(f.fecha_inspeccion)}</td>
                        <td className="td whitespace-nowrap text-muted">{f.inspector || "—"}</td>
                        <td className="td tabular text-right font-medium">{cumplimiento(c.total)}</td>
                        <td className={`td tabular text-right ${c.total.NC ? "font-medium text-bad" : "text-muted"}`}>{c.total.NC}</td>
                        <td className="td tabular text-right text-muted">
                          {c.total.cerrados} / {c.total.exigibles}
                        </td>
                        <td className="td">
                          {f.completa ? (
                            <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md bg-ok/10 px-2 text-[12px] font-medium text-ok">
                              <span className="size-1.5 rounded-full bg-current" />
                              Completa · en indicadores
                            </span>
                          ) : (
                            <span className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-md bg-warn/10 px-2 text-[12px] font-medium text-warn">
                              <span className="size-1.5 rounded-full bg-current" />
                              {c.marcadas} de {c.celdas}
                            </span>
                          )}
                        </td>
                        <td className="td">
                          <div className="flex justify-end gap-1.5">
                            <Link href={`${base}/${f.id}`} className="inline-flex h-7 items-center gap-1 rounded-md border border-line-strong bg-card px-2.5 text-[12.5px] font-medium hover:border-brand-500 hover:text-brand-texto">
                              <PencilLine className="size-3.5" />
                              Abrir
                            </Link>
                            <a href={`/imprimir/inspeccion/${f.id}`} target="_blank" className="inline-flex h-7 items-center gap-1 rounded-md border border-line-strong bg-card px-2.5 text-[12.5px] font-medium hover:border-brand-500 hover:text-brand-texto">
                              <Download className="size-3.5" />
                              Descargar
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Vacio
              icono={ClipboardCheck}
              titulo="Aún no hay hojas de inspección"
              texto="Cada semana (de lunes a domingo) se llena una hoja: marca C, NC, NA o NV por área y escribe la observación. El consolidado, los hallazgos y los indicadores se arman solos."
            />
          )}
        </Panel>
      )}
    </>
  );
}
