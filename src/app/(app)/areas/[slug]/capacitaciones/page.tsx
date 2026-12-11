import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, GraduationCap } from "lucide-react";
import { db } from "@/lib/supabase";
import { SLUG, contextoInocuidad } from "@/lib/inocuidad/servidor";
import { claveOpcion } from "@/lib/diario";
import type { ItemLinea } from "@/lib/types";
import { EvidenciaEnlaces, firmarEvidencias } from "@/components/evidencia";
import { Metricas, PageHeader, Panel, Vacio } from "@/components/gc/ui";
import { cn, fechaCorta } from "@/lib/gc";
import { FormCapacitacion, FormPlan } from "../formularios-inocuidad";

export const metadata = { title: "Capacitaciones" };

export default async function Capacitaciones({ params }: { params: Promise<{ slug: string }> }) {
  if ((await params).slug !== SLUG) notFound();
  const ctx = await contextoInocuidad();
  const ind = ctx.indicadores.capacitaciones;
  const it = ind?.captura?.items;
  if (!ind || !it) notFound();
  const anio = ctx.hoy.slice(0, 4);

  const { data } = await db()
    .from("movimientos")
    .select("id, fecha, valores, lineas, evidencia")
    .eq("indicador_id", ind.id)
    .eq("empresa_id", ctx.empresa.id)
    .gte("fecha", `${anio}-01-01`)
    .order("fecha", { ascending: false });
  const movs = data ?? [];
  const plan = (it.opciones ?? []).map((o) => {
    const hechas = movs.filter((m) => m.valores?.[claveOpcion(o.id)]);
    return { ...o, hechas };
  });
  const realizadas = plan.filter((p) => p.hechas.length).length;
  const participantes = movs.reduce((s, m) => s + (Number(m.valores?.[it.numero?.key ?? "participantes"]) || 0), 0);
  const firmadas = await firmarEvidencias(movs.map((m) => m.evidencia));

  return (
    <>
      <PageHeader
        titulo="Capacitaciones"
        subtitulo={`Plan ${anio} de ${ctx.empresa.nombre}. Lo que registras aquí actualiza solo el indicador «${ind.nombre}».`}
      >
        <Link href={`/areas/${SLUG}`} className="btn-ghost">
          Ver indicador
        </Link>
      </PageHeader>

      <div className="mb-5">
        <Metricas
          items={[
            { titulo: "Del plan", valor: plan.length, detalle: `Capacitaciones previstas en ${anio}` },
            { titulo: "Realizadas", valor: realizadas, detalle: plan.length ? `${Math.round((realizadas / plan.length) * 100)} % del plan` : "Sin plan", estado: realizadas ? "ok" : null },
            { titulo: "Pendientes", valor: plan.length - realizadas, detalle: "Aún sin registrar este año" },
            { titulo: "Participantes", valor: participantes, detalle: "Suma del año" },
          ]}
        />
      </div>

      <div className={ctx.escribir ? "grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]" : ""}>
        <div className="min-w-0 space-y-5">
          <Panel titulo={`Plan ${anio}`} cuenta={plan.length}>
            {plan.length ? (
              <ul className="divide-y divide-line">
                {plan.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                    <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", p.hechas.length ? "bg-ok/10 text-ok" : "bg-card-2 text-subtle")}>
                      {p.hechas.length ? <Check className="size-3.5" /> : <GraduationCap className="size-3.5" />}
                    </span>
                    <p className="min-w-[200px] flex-1 text-[13.5px] font-medium">{p.nombre}</p>
                    {p.hechas.length ? (
                      <span className="text-[12.5px] text-muted">Realizada el {fechaCorta(p.hechas[0].fecha)}</span>
                    ) : (
                      <span className="inline-flex h-6 items-center rounded-md bg-card-2 px-2 text-[12px] font-medium text-muted">Pendiente</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Vacio icono={GraduationCap} titulo="El plan está vacío" texto="Las capacitaciones del plan se definen en el indicador «Capacitaciones»." />
            )}
          </Panel>

          <Panel titulo="Realizadas" cuenta={movs.length}>
            {movs.length ? (
              <ul className="divide-y divide-line">
                {movs.map((m) => {
                  const l = ((m.lineas ?? []) as ItemLinea[])[0];
                  return (
                    <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                      <span className="tabular w-24 shrink-0 text-[12.5px] text-muted">{fechaCorta(m.fecha)}</span>
                      <div className="min-w-[200px] flex-1">
                        <p className="text-[13.5px] font-medium">{l?.titulo ?? "Capacitación"}</p>
                        <p className="text-[12px] text-subtle">
                          {l?.numero ?? "—"} participantes · {l?.ok === false ? "No conforme" : "Conforme"}
                        </p>
                      </div>
                      {m.evidencia && <EvidenciaEnlaces texto={m.evidencia} compacto firmadas={firmadas} />}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-5 py-6 text-center text-[13px] text-muted">Aún no hay capacitaciones registradas en {anio}.</p>
            )}
          </Panel>
        </div>

        {ctx.escribir && (
          <Panel titulo="Registrar capacitación realizada" className="xl:sticky xl:top-20">
            <FormCapacitacion
              areaId={ind.area_id}
              hoy={ctx.hoy}
              obligatoria={ind.captura?.evidencia === "obligatoria"}
              opciones={plan.map((p) => ({ id: p.id, nombre: p.nombre, detalle: p.hechas.length ? "ya realizada" : undefined }))}
            />
            <FormPlan indicadorId={ind.id} opciones={(it.opciones ?? []).map((o) => ({ id: o.id, nombre: o.nombre }))} />
          </Panel>
        )}
      </div>
    </>
  );
}
