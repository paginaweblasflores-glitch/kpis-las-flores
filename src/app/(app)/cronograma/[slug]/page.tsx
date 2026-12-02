import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, ClipboardPen, Download, Flag } from "lucide-react";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo } from "@/lib/data";
import { hoyLima, itemsDe, paraEmpresa, partesFecha, sumarMeses, tiempoEntre, vencimientosA } from "@/lib/diario";
import { MESES_CORTOS } from "@/lib/format";
import { param, type SearchParams } from "@/lib/periodo";
import { puedeRegistrar, puedeVerArea } from "@/lib/permisos";
import { AREAS_CON_CRONOGRAMA } from "@/lib/cronograma";
import { db } from "@/lib/supabase";
import { EvidenciaEnlaces, firmarEvidencias } from "@/components/evidencia";
import { GanttAnual, LeyendaGantt, type FilaGantt, type Tono } from "@/components/gantt-anual";
import { BotonPdf } from "@/components/rango-fechas";
import { Card, EmpresaChip, PageHeader, Vacio, btn, cx } from "@/components/ui";
import type { Empresa, Indicador, Movimiento } from "@/lib/types";

const fecha = (f: string) => {
  const { anio, mes, dia } = partesFecha(f);
  return `${dia} ${MESES_CORTOS[mes - 1].toLowerCase()}. ${anio}`;
};

const TONO_TXT: Record<Tono, string> = { ok: "text-ok", warn: "text-warn", bad: "text-bad", brand: "text-brand", gris: "text-muted" };

function Lado({ tono, fuerte, sub }: { tono: Tono; fuerte: string; sub?: string }) {
  return (
    <>
      <p className={cx("font-semibold", TONO_TXT[tono])}>{fuerte}</p>
      {sub && <p className="text-[11.5px] text-muted">{sub}</p>}
    </>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const cat = await obtenerCatalogo();
  return { title: `Cronograma · ${cat.areas.find((a) => a.slug === slug)?.nombre ?? ""}` };
}

/** Cronograma del año: se alimenta de lo que el área registra; aquí solo se ve. */
export default async function CronogramaPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: SearchParams }) {
  const { slug } = await params;
  const sp = await searchParams;
  const u = await requerirUsuario();
  const cat = await obtenerCatalogo();
  const area = cat.areas.find((a) => a.slug === slug);
  if (!area || !AREAS_CON_CRONOGRAMA.includes(slug)) notFound();
  if (!puedeVerArea(u, area.id)) redirect("/");

  const hoy = hoyLima();
  const anioHoy = partesFecha(hoy).anio;
  const pedido = Number(param(sp, "anio"));
  const anio = Number.isInteger(pedido) && pedido >= 2020 && pedido <= anioHoy + 5 ? pedido : anioHoy;

  const sel = await empresaSeleccionada();
  const elegida = cat.empresas.find((e) => e.slug === sel);
  const empresas = elegida ? [elegida] : cat.empresas;

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title={`Cronograma · ${area.nombre}`}
        subtitle={<span className="font-semibold text-ink">{slug === "sistemas" ? "Proyectos" : (elegida?.nombre ?? "Toda la corporación")}</span>}
      >
        <div className="no-print inline-flex items-center rounded-xl border border-line bg-white p-1 shadow-card" role="group" aria-label="Año">
          <Link href={`/cronograma/${slug}?anio=${anio - 1}`} aria-label="Año anterior" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-canvas">
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <span className="min-w-[56px] text-center text-[15px] font-bold tabular text-ink">{anio}</span>
          <Link href={`/cronograma/${slug}?anio=${anio + 1}`} aria-label="Año siguiente" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-canvas">
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
        <span className="no-print inline-flex flex-wrap gap-2">
          <BotonPdf className={btn.secondary} icono={<Download className="h-4 w-4" />} />
          {puedeRegistrar(u, area.id) && (
            <Link href={slug === "sistemas" ? "/registrar#proyectos" : "/registrar"} className={btn.primary}>
              <ClipboardPen className="h-4 w-4" /> Registrar
            </Link>
          )}
        </span>
      </PageHeader>

      {slug === "sistemas" ? (
        <Proyectos anio={anio} hoy={hoy} />
      ) : (
        <Vencimientos anio={anio} hoy={hoy} empresas={empresas} ind={cat.indicadores.find((i) => i.area_id === area.id && i.captura?.items?.modo === "vencimientos")} />
      )}
    </div>
  );
}

/* ------------------------------- Inocuidad ------------------------------- */

async function Vencimientos({ anio, hoy, empresas, ind }: { anio: number; hoy: string; empresas: Empresa[]; ind: Indicador | undefined }) {
  if (!ind) return <Vacio titulo="Este cronograma aún no está activo" />;
  const { data } = await db()
    .from("movimientos")
    .select("id, empresa_id, fecha, tipo, valores, lineas, evidencia")
    .eq("indicador_id", ind.id)
    .in("empresa_id", empresas.map((e) => e.id))
    .order("fecha", { ascending: false })
    .limit(5000);
  const movs = (data ?? []) as Movimiento[];
  const delAnio = movs.filter((m) => m.tipo === "registro" && m.fecha.startsWith(`${anio}-`));
  const firmadas = await firmarEvidencias(delAnio.map((m) => m.evidencia));

  return (
    <div className="space-y-6">
      {empresas.map((e) => {
        const it = paraEmpresa(ind, e.id).captura!.items!;
        const propios = movs.filter((m) => m.empresa_id === e.id);
        const filas: FilaGantt[] = vencimientosA(it, propios, hoy).map((x) => {
          const meses = x.meses ?? 12;
          const barras: FilaGantt["barras"] = [];
          const banderas: FilaGantt["banderas"] = [];
          x.fechas.forEach((f, i) => {
            const vence = sumarMeses(f, meses);
            const siguiente = x.fechas[i + 1];
            const tono: Tono = !siguiente && x.estado === "por_vencer" ? "warn" : "ok";
            barras.push({ desde: f, hasta: siguiente && siguiente < vence ? siguiente : vence, tono, texto: `${x.nombre}: vigente del ${fecha(f)} al ${fecha(vence)}` });
            banderas.push({ fecha: f, tono: "ok", texto: `Renovado el ${fecha(f)}` });
            // Tiempo sin cobertura: venció y no se renovó a tiempo
            const limite = siguiente ?? hoy;
            if (limite > vence) barras.push({ desde: vence, hasta: limite, tono: "bad", texto: `${x.nombre}: vencido desde el ${fecha(vence)}` });
          });
          // Cuándo toca renovar: según la última renovación y, después, cada periodo
          for (let f = x.vence, n = 0; f && partesFecha(f).anio <= anio && n < 120; f = sumarMeses(f, meses), n++) {
            if (n > 0 && f <= hoy) continue; // lo que ya pasó se ve en la barra roja
            banderas.push({ fecha: f, tono: "bad", hueca: f > hoy, texto: f > hoy ? `Toca renovar el ${fecha(f)}` : `Venció el ${fecha(f)}` });
          }
          const lado = !x.vence ? (
            <Lado tono="gris" fuerte="Sin fecha" sub="Falta la última renovación" />
          ) : x.estado === "vencido" ? (
            <Lado tono="bad" fuerte={`Venció hace ${tiempoEntre(x.vence, hoy)}`} sub={fecha(x.vence)} />
          ) : (
            <Lado tono={x.estado === "por_vencer" ? "warn" : "ok"} fuerte={`Faltan ${tiempoEntre(hoy, x.vence)}`} sub={`Vence el ${fecha(x.vence)}`} />
          );
          return { id: x.id, nombre: x.nombre, sub: `Cada ${meses} ${meses === 1 ? "mes" : "meses"}`, barras, banderas, lado };
        });
        const hechos = delAnio.filter((m) => m.empresa_id === e.id);
        return (
          <Card key={e.id} className="overflow-hidden">
            <div className="border-b border-line-2 px-5 py-3.5">
              <EmpresaChip empresa={e} />
            </div>
            {filas.length ? <GanttAnual anio={anio} hoy={hoy} filas={filas} titulo={`Año ${anio}`} ladoTitulo="Tiempo restante" /> : <Vacio titulo="Aún no hay vencimientos en la lista" />}
            <LeyendaGantt
              items={[
                { tono: "ok", tipo: "bandera", texto: "Renovado" },
                { tono: "ok", tipo: "barra", texto: "Vigente" },
                { tono: "warn", tipo: "barra", texto: "Vence en 30 días o menos" },
                { tono: "bad", tipo: "barra", texto: "Vencido" },
                { tono: "bad", tipo: "hueca", texto: "Toca renovar" },
              ]}
            />
            {hechos.length > 0 && (
              <div className="border-t border-line-2">
                <p className="px-5 pt-3.5 text-[13.5px] font-semibold text-ink">Lo hecho en {anio}</p>
                <ul className="divide-y divide-line-2 px-5 pb-2">
                  {hechos.map((m) => (
                    <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-[13.5px]">
                      <Flag className="h-4 w-4 text-ok" fill="currentColor" aria-hidden />
                      <span className="w-[120px] text-ink-2">{fecha(m.fecha)}</span>
                      <span className="min-w-0 flex-1 font-medium text-ink">
                        {itemsDe(ind, m)
                          .map((x) => x.titulo)
                          .join(", ")}
                      </span>
                      <EvidenciaEnlaces texto={m.evidencia} firmadas={firmadas} compacto />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

/* -------------------------------- Sistemas ------------------------------- */

interface Proyecto {
  id: string;
  nombre: string;
  responsable: string;
  fecha_inicio: string;
  fecha_fin: string;
}

interface Etapa {
  id: string;
  proyecto_id: string;
  nombre: string;
  fecha_inicio: string;
  fecha_fin: string;
  avance: number;
}

async function Proyectos({ anio, hoy }: { anio: number; hoy: string }) {
  const [p, e] = await Promise.all([
    db().from("proyectos").select("id, nombre, responsable, fecha_inicio, fecha_fin").lte("fecha_inicio", `${anio}-12-31`).gte("fecha_fin", `${anio}-01-01`).order("fecha_inicio", { ascending: false }),
    db().from("proyecto_actividades").select("id, proyecto_id, nombre, fecha_inicio, fecha_fin, avance").order("fecha_inicio").order("creado_en"),
  ]);
  if (p.error || e.error) return <Vacio titulo="No se pudieron cargar los proyectos" />;
  const proyectos = (p.data ?? []) as Proyecto[];
  const etapas = (e.data ?? []) as Etapa[];

  const filas: FilaGantt[] = proyectos.flatMap((x) => {
    const propias = etapas.filter((t) => t.proyecto_id === x.id);
    const total = propias.length ? Math.round(propias.reduce((s, t) => s + t.avance, 0) / propias.length) : 0;
    const actual = propias.find((t) => t.avance < 100);
    const termino = propias.length > 0 && !actual;
    const atrasado = !termino && hoy > x.fecha_fin;
    const estado = termino
      ? "Terminado"
      : atrasado
        ? `Atrasado ${tiempoEntre(x.fecha_fin, hoy)}`
        : hoy < x.fecha_inicio
          ? `Empieza en ${tiempoEntre(hoy, x.fecha_inicio)}`
          : `Faltan ${tiempoEntre(hoy, x.fecha_fin)}`;
    const cabeza: FilaGantt = {
      id: x.id,
      nombre: x.nombre,
      sub: x.responsable,
      principal: true,
      barras: [{ desde: x.fecha_inicio, hasta: x.fecha_fin, tono: atrasado ? "bad" : termino ? "ok" : "brand", avance: total, texto: `${x.nombre}: ${total} % · ${fecha(x.fecha_inicio)} – ${fecha(x.fecha_fin)}` }],
      banderas: [{ fecha: x.fecha_fin, tono: termino ? "ok" : "bad", hueca: !termino, texto: `Entrega: ${fecha(x.fecha_fin)}` }],
      lado: (
        <>
          <p className="text-[17px] font-bold tabular text-ink">{total} %</p>
          <p className={cx("text-[11.5px]", atrasado ? "text-bad" : "text-muted")}>{estado}</p>
        </>
      ),
    };
    return [
      cabeza,
      ...propias.map((t): FilaGantt => {
        const hecha = t.avance >= 100;
        const tarde = !hecha && hoy > t.fecha_fin;
        const enCurso = !hecha && t.id === actual?.id;
        const tono: Tono = hecha ? "ok" : tarde ? "bad" : enCurso ? "brand" : "gris";
        return {
          id: t.id,
          nombre: t.nombre,
          sub: `${fecha(t.fecha_inicio)} – ${fecha(t.fecha_fin)}`,
          principal: false,
          barras: [{ desde: t.fecha_inicio, hasta: t.fecha_fin, tono, avance: t.avance, texto: `${t.nombre}: ${t.avance} %` }],
          banderas: hecha ? [{ fecha: t.fecha_fin, tono: "ok", texto: `${t.nombre}: terminada` }] : [],
          lado: <Lado tono={tono} fuerte={`${t.avance} %`} sub={hecha ? "Terminada" : tarde ? "Atrasada" : enCurso ? "Aquí estamos" : "Por empezar"} />,
        };
      }),
    ];
  });

  return (
    <Card className="overflow-hidden">
      {filas.length ? <GanttAnual anio={anio} hoy={hoy} filas={filas} titulo={`Año ${anio}`} ladoTitulo="Avance" /> : <Vacio titulo={`Sin proyectos en ${anio}`} />}
      <LeyendaGantt
        items={[
          { tono: "ok", tipo: "barra", texto: "Terminado" },
          { tono: "brand", tipo: "barra", texto: "En curso" },
          { tono: "gris", tipo: "barra", texto: "Por empezar" },
          { tono: "bad", tipo: "barra", texto: "Atrasado" },
          { tono: "ok", tipo: "bandera", texto: "Etapa terminada" },
          { tono: "bad", tipo: "hueca", texto: "Fecha de entrega" },
        ]}
      />
    </Card>
  );
}
