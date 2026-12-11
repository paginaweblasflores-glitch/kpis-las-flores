import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, ExternalLink } from "lucide-react";
import { db } from "@/lib/supabase";
import { SLUG, contextoInocuidad } from "@/lib/inocuidad/servidor";
import { vencimientosA, type EstadoVencimiento } from "@/lib/diario";
import { EvidenciaEnlaces, firmarEvidencias } from "@/components/evidencia";
import { Metricas, PageHeader, Panel, Vacio } from "@/components/gc/ui";
import { cn, fechaCorta, tiempoRestante } from "@/lib/gc";
import { FormRenovacion } from "../formularios-inocuidad";

export const metadata = { title: "Vencimientos" };

const ESTADO: Record<EstadoVencimiento, { texto: string; clase: string }> = {
  vigente: { texto: "Vigente", clase: "bg-ok/10 text-ok" },
  por_vencer: { texto: "Por vencer", clase: "bg-warn/10 text-warn" },
  vencido: { texto: "Vencido", clase: "bg-bad/10 text-bad" },
  sin_fecha: { texto: "Sin registro", clase: "bg-card-2 text-muted" },
};

const ciclo = (m: number) => (m === 1 ? "Cada mes" : m % 12 === 0 ? (m === 12 ? "Cada año" : `Cada ${m / 12} años`) : `Cada ${m} meses`);

export default async function Vencimientos({ params }: { params: Promise<{ slug: string }> }) {
  if ((await params).slug !== SLUG) notFound();
  const ctx = await contextoInocuidad();
  const ind = ctx.indicadores.vencimientos;
  const it = ind?.captura?.items;
  if (!ind || !it) notFound();

  const { data } = await db()
    .from("movimientos")
    .select("id, fecha, tipo, valores, lineas, evidencia, creado_en")
    .eq("indicador_id", ind.id)
    .eq("empresa_id", ctx.empresa.id)
    .order("fecha", { ascending: false });
  const movs = data ?? [];
  const lista = vencimientosA(it, movs, ctx.hoy);
  const cuenta = (e: EstadoVencimiento) => lista.filter((x) => x.estado === e).length;
  const firmadas = await firmarEvidencias(movs.slice(0, 30).map((m) => m.evidencia));
  const nombreDe = new Map((it.opciones ?? []).map((o) => [o.id, o.nombre]));

  return (
    <>
      <PageHeader
        titulo="Vencimientos"
        subtitulo={`Certificados y servicios de ${ctx.empresa.nombre}. Cada renovación que registras aquí actualiza sola el indicador «${ind.nombre}». La campanita avisa un mes antes.`}
      >
        <Link href={`/areas/${SLUG}`} className="btn-ghost">
          Ver indicador
        </Link>
      </PageHeader>

      <div className="mb-5">
        <Metricas
          items={[
            { titulo: "Controles", valor: lista.length, detalle: "Del Anexo C del MOF" },
            { titulo: "Vigentes", valor: cuenta("vigente"), detalle: "Más de un mes por delante", estado: cuenta("vigente") ? "ok" : null },
            { titulo: "Por vencer", valor: cuenta("por_vencer"), detalle: "Vencen en 30 días o menos", estado: cuenta("por_vencer") ? "mal" : null },
            { titulo: "Vencidos o sin registro", valor: cuenta("vencido") + cuenta("sin_fecha"), detalle: cuenta("vencido") ? "Renovar cuanto antes" : "Ninguno vencido", estado: cuenta("vencido") ? "mal" : "ok" },
          ]}
        />
      </div>

      <div className={ctx.escribir ? "grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]" : ""}>
        <div className="min-w-0 space-y-5">
          <Panel titulo="Controles" cuenta={lista.length}>
            <div className="overflow-x-auto">
              <table className="tabla min-w-[760px]">
                <thead>
                  <tr>
                    <th className="th">Control</th>
                    <th className="th">Frecuencia</th>
                    <th className="th">Última renovación</th>
                    <th className="th">Vence</th>
                    <th className="th">Tiempo restante</th>
                    <th className="th">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((v) => {
                    const e = ESTADO[v.estado];
                    return (
                      <tr key={v.id}>
                        <td className="td min-w-[200px] font-medium">{v.nombre}</td>
                        <td className="td whitespace-nowrap text-muted">{ciclo(v.meses ?? 12)}</td>
                        <td className="td tabular whitespace-nowrap text-muted">{fechaCorta(v.ultima)}</td>
                        <td className="td tabular font-medium whitespace-nowrap">{fechaCorta(v.vence)}</td>
                        <td className={cn("td whitespace-nowrap", v.estado === "vencido" ? "font-medium text-bad" : v.estado === "por_vencer" ? "font-medium text-warn" : "text-muted")}>
                          {v.vence ? tiempoRestante(ctx.hoy, v.vence) : "—"}
                        </td>
                        <td className="td">
                          <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[12px] font-medium whitespace-nowrap", e.clase)}>
                            <span className="size-1.5 rounded-full bg-current" />
                            {e.texto}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel titulo="Renovaciones registradas" cuenta={movs.length}>
            {movs.length ? (
              <ul className="divide-y divide-line">
                {movs.slice(0, 30).map((m) => {
                  const op = Object.keys(m.valores ?? {}).find((k) => k.startsWith("t_"))?.slice(2) ?? "";
                  return (
                    <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                      <CalendarClock className="size-4 shrink-0 text-ok" aria-hidden />
                      <span className="tabular w-24 shrink-0 text-[12.5px] text-muted">{fechaCorta(m.fecha)}</span>
                      <p className="min-w-[180px] flex-1 text-[13.5px] font-medium">{nombreDe.get(op) ?? "Renovación"}</p>
                      {m.evidencia && <EvidenciaEnlaces texto={m.evidencia} compacto firmadas={firmadas} />}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Vacio icono={CalendarClock} titulo="Sin renovaciones" texto="Registra la última renovación de cada control: el sistema calcula cuándo vence." />
            )}
          </Panel>
        </div>

        {ctx.escribir && (
          <Panel titulo="Registrar renovación" className="xl:sticky xl:top-20">
            <FormRenovacion areaId={ind.area_id} opciones={(it.opciones ?? []).map((o) => ({ id: o.id, nombre: o.nombre }))} hoy={ctx.hoy} />
            <p className="flex items-center gap-1.5 border-t border-line px-5 py-3 text-[12px] text-subtle">
              <ExternalLink className="size-3.5" />
              Se suma al indicador «{ind.nombre}» del mes.
            </p>
          </Panel>
        )}
      </div>
    </>
  );
}
