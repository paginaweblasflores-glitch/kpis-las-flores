import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Gauge, Zap } from "lucide-react";
import { db } from "@/lib/supabase";
import { SLUG, contextoInocuidad } from "@/lib/inocuidad/servidor";
import { agregar, itemsDe, paraEmpresa, principalDe, usaHistorial } from "@/lib/diario";
import { fmtNumero, nombreMes } from "@/lib/format";
import type { Indicador, Movimiento } from "@/lib/types";
import { PageHeader, Panel } from "@/components/gc/ui";
import { Copiar } from "@/components/gc/copiar";
import { cn, fechaCorta, sumarMeses } from "@/lib/gc";

export const metadata = { title: "Para el KPI" };

type Mov = { id: string; fecha: string; tipo: "registro"; valores: Record<string, number | null>; lineas: Movimiento["lineas"]; detalle: string | null; creado_en: string };

/** Valor del resultado como se muestra en el panel de gerencia. */
function textoResultado(ind: Indicador, v: number | null) {
  if (v === null) return "Sin datos";
  return ind.calculo === "ratio" ? `${v.toFixed(1)} %` : fmtNumero(v, ind.unidad);
}

export default async function ParaElKpi({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ mes?: string }> }) {
  if ((await params).slug !== SLUG) notFound();
  const ctx = await contextoInocuidad();
  const sp = await searchParams;
  const mes = /^\d{4}-\d{2}$/.test(sp.mes ?? "") && sp.mes! <= ctx.hoy.slice(0, 7) ? sp.mes! : ctx.hoy.slice(0, 7);
  const desde = `${mes}-01`;
  const finMes = sumarMeses(desde, 1).slice(0, 7);
  const ultimo = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const hasta = ultimo < ctx.hoy ? ultimo : ctx.hoy;

  const indicadores = [ctx.indicadores.inspecciones, ctx.indicadores.registros, ctx.indicadores.hallazgos, ctx.indicadores.capacitaciones, ctx.indicadores.vencimientos].filter(
    (i): i is Indicador => Boolean(i),
  );
  const { data } = await db()
    .from("movimientos")
    .select("id, fecha, tipo, valores, lineas, detalle, creado_en, indicador_id")
    .eq("empresa_id", ctx.empresa.id)
    .in(
      "indicador_id",
      indicadores.map((i) => i.id),
    )
    .lte("fecha", ultimo)
    .order("fecha");
  const movs = (data ?? []) as (Mov & { indicador_id: number })[];

  const filas = indicadores.map((base) => {
    const ind = paraEmpresa(base, ctx.empresa.id);
    const propios = movs.filter((m) => m.indicador_id === ind.id);
    const historial = usaHistorial(ind);
    const delMes = propios.filter((m) => m.fecha >= desde && m.fecha <= ultimo);
    const v = agregar(ind, historial ? propios : delMes, { desde, hasta });
    const valor = principalDe(ind, v);
    const datos = ind.campos.filter((c) => v && v[c.key] !== null && v[c.key] !== undefined).map((c) => `${c.label}: ${fmtNumero(v![c.key], c.unidad)}`);
    const detalle = delMes.flatMap((m) => itemsDe(ind, m).map((l) => `${fechaCorta(m.fecha)} · ${l.titulo}`));
    const texto = [`${ind.nombre} — ${nombreMes(Number(mes.slice(5, 7)))} ${mes.slice(0, 4)}, ${ctx.empresa.nombre}`, `Resultado: ${textoResultado(ind, valor)}`, ...datos].join("\n");
    return { ind, valor, datos, detalle, texto, registros: delMes.length };
  });

  const nombre = `${nombreMes(Number(mes.slice(5, 7)))} ${mes.slice(0, 4)}`;
  const anterior = sumarMeses(desde, -1).slice(0, 7);
  const base = `/areas/${SLUG}/kpi`;

  return (
    <>
      <PageHeader titulo="Para el KPI" subtitulo={`Lo que el módulo envió a los indicadores de ${ctx.empresa.nombre} en ${nombre}. Se calcula solo a partir de las inspecciones, vencimientos y capacitaciones.`}>
        <div className="flex items-center gap-1">
          <Link href={`${base}?mes=${anterior}`} className="btn-ghost h-9 px-2" aria-label="Mes anterior">
            <ChevronLeft className="size-4" />
          </Link>
          <span className="min-w-[130px] text-center text-[13.5px] font-medium">{nombre}</span>
          {finMes <= ctx.hoy.slice(0, 7) ? (
            <Link href={`${base}?mes=${finMes}`} className="btn-ghost h-9 px-2" aria-label="Mes siguiente">
              <ChevronRight className="size-4" />
            </Link>
          ) : (
            <span className="w-9" />
          )}
        </div>
      </PageHeader>

      <p className="mb-5 flex items-start gap-2 rounded-md border border-brand-500/25 bg-brand-500/[0.05] px-3.5 py-3 text-[13px] text-ink">
        <Zap className="mt-0.5 size-4 shrink-0 text-brand-texto" />
        <span>
          Estos indicadores ya <b className="font-semibold">no se registran a mano</b>: cada inspección completa, renovación o capacitación del módulo se suma al panel de gerencia en el momento. Esta página sirve para revisar el mes y copiar el resumen.
        </span>
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        {filas.map((f) => (
          <Panel
            key={f.ind.id}
            titulo={f.ind.nombre}
            accion={<Copiar texto={f.texto} />}
          >
            <div className="flex items-end justify-between gap-4 px-5 pt-4">
              <div>
                <p className="text-[12px] font-medium tracking-wide text-subtle uppercase">Resultado del mes</p>
                <p className={cn("tabular text-[26px] font-semibold", f.valor === null && "text-[18px] text-faint")}>{textoResultado(f.ind, f.valor)}</p>
              </div>
              <p className="pb-1.5 text-[12.5px] text-muted">
                {f.registros} {f.registros === 1 ? "registro" : "registros"} en el mes
              </p>
            </div>
            {f.datos.length > 0 && (
              <ul className="flex flex-wrap gap-x-4 gap-y-1 px-5 pt-2 text-[12.5px] text-muted">
                {f.datos.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
            {f.detalle.length > 0 ? (
              <details className="mt-3 border-t border-line">
                <summary className="cursor-pointer px-5 py-2.5 text-[12.5px] font-medium text-brand-texto">Ver el detalle ({f.detalle.length})</summary>
                <ul className="scroll-fino max-h-64 space-y-1.5 overflow-y-auto px-5 pb-4 text-[12.5px] text-ink-2">
                  {f.detalle.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </details>
            ) : (
              <p className="mt-3 border-t border-line px-5 py-3 text-[12.5px] text-subtle">Sin registros en {nombre}.</p>
            )}
          </Panel>
        ))}
      </div>

      <p className="mt-6 flex items-center gap-1.5 text-[12.5px] text-muted">
        <Gauge className="size-4" />
        Así se ven en el
        <Link href={`/areas/${SLUG}`} className="font-medium text-brand-texto hover:underline">
          tablero de indicadores de Inocuidad
        </Link>
        .
      </p>
    </>
  );
}
