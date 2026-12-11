import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ClipboardCheck, Trash2 } from "lucide-react";
import { db } from "@/lib/supabase";
import { SLUG, contextoInocuidad } from "@/lib/inocuidad/servidor";
import { ESTADOS_HALLAZGO } from "@/lib/inocuidad/core";
import { EvidenciaEnlaces, firmarEvidencias } from "@/components/evidencia";
import { Metricas, PageHeader, Panel, Segmentos, Vacio } from "@/components/gc/ui";
import { BotonFila } from "@/components/gc/form-accion";
import { cn, fechaCorta } from "@/lib/gc";
import { cambiarEstadoHallazgo, eliminarHallazgo } from "../acciones-inocuidad";
import { FormHallazgo } from "../formularios-inocuidad";

export const metadata = { title: "Hallazgos" };

type Fila = {
  id: string;
  origen: "inspeccion" | "registro";
  fecha: string;
  lugar: string;
  hallazgo: string;
  accion: string | null;
  responsable: string | null;
  plazo: string | null;
  estado: "pendiente" | "en_atencion" | "solucionado";
  cerrado_en: string | null;
  evidencia: string | null;
  hoja?: string;
};

const CLASE: Record<Fila["estado"], string> = {
  pendiente: "bg-bad/10 text-bad",
  en_atencion: "bg-warn/10 text-warn",
  solucionado: "bg-ok/10 text-ok",
};

export default async function Hallazgos({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ ver?: string }> }) {
  if ((await params).slug !== SLUG) notFound();
  const ctx = await contextoInocuidad();
  const ver = (await searchParams).ver === "todos" ? "todos" : (await searchParams).ver === "solucionados" ? "solucionados" : "abiertos";
  const s = db();
  const [{ data: deHojas }, { data: sueltos, error }] = await Promise.all([
    s
      .from("inocuidad_hallazgo")
      .select("id, zona_texto, hallazgo, accion, responsable, plazo, estado, cerrado_en, inspeccion:inocuidad_inspeccion!inner(id, fecha_inspeccion)")
      .eq("empresa_id", ctx.empresa.id)
      .limit(500),
    s.from("inocuidad_hallazgo_registro").select("id, fecha, zona_texto, hallazgo, accion, responsable, plazo, estado, cerrado_en, evidencia").eq("empresa_id", ctx.empresa.id).limit(500),
  ]);

  const filas: Fila[] = [
    ...((deHojas ?? []) as unknown as { id: string; zona_texto: string | null; hallazgo: string; accion: string | null; responsable: string | null; plazo: string | null; estado: Fila["estado"]; cerrado_en: string | null; inspeccion: { id: string; fecha_inspeccion: string } }[]).map(
      (h): Fila => ({ ...h, origen: "inspeccion", fecha: h.inspeccion.fecha_inspeccion, lugar: h.zona_texto || "Inspección", evidencia: null, hoja: h.inspeccion.id }),
    ),
    ...((sueltos ?? []) as (Omit<Fila, "origen" | "lugar"> & { zona_texto: string | null })[]).map((h): Fila => ({ ...h, origen: "registro", lugar: h.zona_texto || "—" })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));

  const abiertos = filas.filter((f) => f.estado !== "solucionado");
  const mes = ctx.hoy.slice(0, 7);
  const lista = ver === "abiertos" ? abiertos : ver === "solucionados" ? filas.filter((f) => f.estado === "solucionado") : filas;
  const firmadas = await firmarEvidencias(lista.map((f) => f.evidencia));
  const base = `/areas/${SLUG}/hallazgos`;

  return (
    <>
      <PageHeader titulo="Hallazgos" subtitulo={`Hallazgos de ${ctx.empresa.nombre}: los de la inspección semanal y los que se encuentran en cualquier otro momento. Cada uno cuenta solo en el indicador «Hallazgos».`} />

      <div className="mb-5">
        <Metricas
          items={[
            { titulo: "Sin solucionar", valor: abiertos.length, detalle: "Pendientes y en atención", estado: abiertos.length ? "mal" : "ok" },
            { titulo: "En atención", valor: filas.filter((f) => f.estado === "en_atencion").length, detalle: "Con la acción en curso" },
            { titulo: "Del mes", valor: filas.filter((f) => f.fecha.startsWith(mes)).length, detalle: "Encontrados este mes" },
            { titulo: "Solucionados del mes", valor: filas.filter((f) => f.cerrado_en?.startsWith(mes)).length, detalle: "Cerrados este mes", estado: "ok" },
          ]}
        />
      </div>

      <div className={ctx.escribir ? "grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]" : ""}>
        <Panel
          titulo="Hallazgos"
          cuenta={lista.length}
          accion={
            <Segmentos
              actual={ver}
              opciones={[
                { valor: "abiertos", texto: "Sin solucionar", href: base, cuenta: abiertos.length },
                { valor: "solucionados", texto: "Solucionados", href: `${base}?ver=solucionados` },
                { valor: "todos", texto: "Todos", href: `${base}?ver=todos` },
              ]}
            />
          }
        >
          {error && <p className="border-b border-line px-5 py-3 text-[13px] text-warn">Falta ejecutar database/25_inocuidad_hallazgos.sql en Supabase para registrar hallazgos fuera de la inspección.</p>}
          {lista.length ? (
            <ul className="divide-y divide-line">
              {lista.map((f) => (
                <li key={f.id} className="space-y-2 px-5 py-3.5">
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                    <AlertTriangle className={cn("mt-0.5 size-4 shrink-0", f.estado === "solucionado" ? "text-ok" : "text-warn")} aria-hidden />
                    <div className="min-w-[220px] flex-1">
                      <p className="text-[13.5px] font-medium">{f.hallazgo}</p>
                      <p className="text-[12px] text-subtle">
                        {fechaCorta(f.fecha)} · {f.lugar} ·{" "}
                        {f.hoja ? (
                          <Link href={`/areas/${SLUG}/inspeccion/${f.hoja}`} className="inline-flex items-center gap-1 text-brand-texto hover:underline">
                            <ClipboardCheck className="size-3" />
                            Inspección semanal
                          </Link>
                        ) : (
                          "Registrado aparte"
                        )}
                      </p>
                      {(f.accion || f.responsable || f.plazo) && (
                        <p className="mt-1 text-[12.5px] text-ink-2">
                          {f.accion && <>Acción: {f.accion}</>}
                          {f.responsable && <> · Responsable: {f.responsable}</>}
                          {f.plazo && <> · Plazo: {f.plazo}</>}
                        </p>
                      )}
                    </div>
                    <span className={cn("inline-flex h-6 items-center rounded-md px-2 text-[12px] font-medium whitespace-nowrap", CLASE[f.estado])}>
                      {ESTADOS_HALLAZGO.find((e) => e.valor === f.estado)?.texto}
                      {f.cerrado_en && ` · ${fechaCorta(f.cerrado_en)}`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pl-7">
                    {f.evidencia && <EvidenciaEnlaces texto={f.evidencia} compacto firmadas={firmadas} />}
                    {ctx.escribir &&
                      ESTADOS_HALLAZGO.filter((e) => e.valor !== f.estado).map((e) => (
                        <BotonFila key={e.valor} action={cambiarEstadoHallazgo} campos={{ id: f.id, origen: f.origen, valor: e.valor }} className="h-7 border border-line-strong bg-white px-2.5 text-[12px] hover:border-brand-500 hover:text-brand-texto">
                          {e.valor === "solucionado" ? "Marcar solucionado" : e.valor === "en_atencion" ? "En atención" : "Volver a pendiente"}
                        </BotonFila>
                      ))}
                    {ctx.escribir && f.origen === "registro" && (
                      <BotonFila action={eliminarHallazgo} campos={{ id: f.id }} title="Borrar (registrado por error)" className="h-7 px-2 text-muted hover:text-bad">
                        <Trash2 className="size-3.5" />
                      </BotonFila>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Vacio icono={AlertTriangle} titulo={ver === "abiertos" ? "Ningún hallazgo sin solucionar" : "Sin hallazgos"} texto="Los hallazgos de la inspección semanal aparecen aquí solos; los demás regístralos con el formulario." />
          )}
        </Panel>

        {ctx.escribir && (
          <Panel titulo="Registrar hallazgo" className="xl:sticky xl:top-20">
            <FormHallazgo areaId={ctx.area.id} hoy={ctx.hoy} />
          </Panel>
        )}
      </div>
    </>
  );
}
