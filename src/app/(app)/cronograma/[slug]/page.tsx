import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, ClipboardPen, Download, ExternalLink, Flag } from "lucide-react";
import { empresaSeleccionada, requerirUsuario } from "@/lib/auth";
import { obtenerCatalogo } from "@/lib/data";
import { hoyLima, itemsDe, paraEmpresa, partesFecha, sumarMeses, tiempoEntre, vencimientosA } from "@/lib/diario";
import { MESES_CORTOS } from "@/lib/format";
import { param, type SearchParams } from "@/lib/periodo";
import { puedeRegistrar, puedeVerArea } from "@/lib/permisos";
import { AREAS_CON_CRONOGRAMA, LEYENDA_FASES, colorFase } from "@/lib/cronograma";
import { db } from "@/lib/supabase";
import { EvidenciaEnlaces, firmarEvidencias } from "@/components/evidencia";
import { Gantt, LeyendaGantt, escalaPara, type FilaGantt, type Tono } from "@/components/gantt";
import { BotonPdf } from "@/components/rango-fechas";
import { Card, EmpresaChip, PageHeader, Vacio, btn, btnSm, cx } from "@/components/ui";
import type { Empresa, Indicador, Movimiento } from "@/lib/types";
import { COLOR_UNICO } from "@/lib/paleta";
import { FormRenovacion } from "@/app/(app)/areas/[slug]/formularios-inocuidad";

const fecha = (f: string) => {
  const { anio, mes, dia } = partesFecha(f);
  return `${dia} ${MESES_CORTOS[mes - 1].toLowerCase()}. ${anio}`;
};

const VIGENTE = COLOR_UNICO;

const TONO_TXT: Record<Tono, string> = { ok: "text-ok", warn: "text-warn", bad: "text-bad", brand: "text-brand", gris: "text-muted" };

function Lado({ tono, fuerte, sub, color }: { tono: Tono; fuerte: string; sub?: string; color?: string }) {
  return (
    <>
      <p className={cx("font-semibold", !color && TONO_TXT[tono])} style={{ color }}>{fuerte}</p>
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
  const indVenc = cat.indicadores.find((i) => i.area_id === area.id && i.captura?.items?.modo === "vencimientos");

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader
        title={`Cronograma · ${area.nombre}`}
        subtitle={<span className="font-semibold text-ink">{slug === "sistemas" ? `Proyectos${elegida ? ` · ${elegida.nombre}` : ""}` : (elegida?.nombre ?? "Toda la corporación")}</span>}
      >
        {slug !== "sistemas" && (
          <div className="no-print inline-flex items-center rounded-xl border border-line bg-white p-1 shadow-card" role="group" aria-label="Año">
            <Link href={`/cronograma/${slug}?anio=${anio - 1}`} aria-label="Año anterior" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-canvas">
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <span className="min-w-[56px] text-center text-[15px] font-bold tabular text-ink">{anio}</span>
            <Link href={`/cronograma/${slug}?anio=${anio + 1}`} aria-label="Año siguiente" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-canvas">
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        )}
        <span className="no-print inline-flex flex-wrap gap-2">
          <BotonPdf className={btn.secondary} icono={<Download className="h-4 w-4" />} />
          {puedeRegistrar(u, area.id) && (
            <Link href={slug === "sistemas" ? "/registrar#proyectos" : `/cronograma/${slug}?anio=${anio}&registrar=1#registrar`} className={btn.primary}>
              <ClipboardPen className="h-4 w-4" /> Registrar
            </Link>
          )}
        </span>
      </PageHeader>

      {slug === "inocuidad" && param(sp, "registrar") && puedeRegistrar(u, area.id) && indVenc?.captura?.items && (
        <div id="registrar" className="mb-6 scroll-mt-20 rounded-[6px] border border-line bg-card shadow-card">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
            <p className="text-[14px] font-semibold">Registrar renovación{elegida ? ` · ${elegida.nombre}` : ""}</p>
            <Link href={`/cronograma/${slug}?anio=${anio}`} className="text-[12.5px] font-medium text-muted hover:text-ink">
              Cerrar
            </Link>
          </div>
          <div className="max-w-xl">
            <FormRenovacion areaId={area.id} hoy={hoy} opciones={(paraEmpresa(indVenc, elegida?.id ?? cat.empresas[0].id).captura?.items?.opciones ?? []).map((o) => ({ id: o.id, nombre: o.nombre }))} />
          </div>
        </div>
      )}

      {slug === "sistemas" ? (
        <Proyectos hoy={hoy} empresaId={elegida?.id} />
      ) : (
        <Vencimientos anio={anio} hoy={hoy} empresas={empresas} ind={indVenc} />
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
            // Vigente en turquesa; por vencer, ámbar
            barras.push({ desde: f, hasta: siguiente && siguiente < vence ? siguiente : vence, tono, color: tono === "ok" ? VIGENTE : undefined, texto: `${x.nombre}: vigente del ${fecha(f)} al ${fecha(vence)}` });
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
            {filas.length ? <Gantt desde={`${anio}-01-01`} hasta={`${anio}-12-31`} escala="mes" hoy={hoy} filas={filas} titulo={`Año ${anio}`} ladoTitulo="Tiempo restante" /> : <Vacio titulo="Aún no hay vencimientos en la lista" />}
            <LeyendaGantt
              items={[
                { tono: "ok", tipo: "bandera", texto: "Renovado" },
                { tono: "ok", tipo: "barra", texto: "Vigente", color: VIGENTE },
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
  /** Sistema publicado (columna de database/18) */
  enlace?: string | null;
  /** Negocio (columna de database/19); sin negocio es de toda la corporación */
  empresa_id?: number | null;
}

interface Etapa {
  id: string;
  proyecto_id: string;
  nombre: string;
  responsable: string;
  fecha_inicio: string;
  fecha_fin: string;
  avance: number;
}

const diaMes = (f: string) => fecha(f).replace(/ [0-9]{4}$/, "");
const dias = (desde: string, hasta: string) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 864e5) + 1;

/** Cada proyecto se despliega con su propio diagrama, del largo que dure. */
async function Proyectos({ hoy, empresaId }: { hoy: string; empresaId?: number }) {
  const [p, e] = await Promise.all([
    db().from("proyectos").select("*").order("fecha_inicio", { ascending: false }),
    db().from("proyecto_actividades").select("id, proyecto_id, nombre, responsable, fecha_inicio, fecha_fin, avance").order("fecha_inicio").order("creado_en"),
  ]);
  if (p.error || e.error) return <Vacio titulo="No se pudieron cargar los proyectos" />;
  // Los del negocio elegido y los de toda la corporación
  const proyectos = ((p.data ?? []) as Proyecto[]).filter((x) => !empresaId || !x.empresa_id || x.empresa_id === empresaId);
  const etapas = (e.data ?? []) as Etapa[];
  if (!proyectos.length) return <Vacio titulo="Aún no hay proyectos de este negocio" />;

  return (
    <div className="space-y-4">
      {proyectos.map((x) => (
        <TarjetaProyecto key={x.id} x={x} etapas={etapas.filter((t) => t.proyecto_id === x.id)} hoy={hoy} />
      ))}
    </div>
  );
}

function TarjetaProyecto({ x, etapas, hoy }: { x: Proyecto; etapas: Etapa[]; hoy: string }) {
  const total = etapas.length ? Math.round(etapas.reduce((s, t) => s + t.avance, 0) / etapas.length) : 0;
  const actual = etapas.find((t) => t.avance < 100);
  const termino = etapas.length > 0 && !actual;
  const atrasado = !termino && hoy > x.fecha_fin;
  const estado = termino
    ? "Terminado"
    : atrasado
      ? `Atrasado ${tiempoEntre(x.fecha_fin, hoy)}`
      : hoy < x.fecha_inicio
        ? `Empieza en ${tiempoEntre(hoy, x.fecha_inicio)}`
        : `Faltan ${tiempoEntre(hoy, x.fecha_fin)}`;
  // El diagrama abarca el proyecto y sus etapas, aunque alguna se salga
  const desde = etapas.reduce((m, t) => (t.fecha_inicio < m ? t.fecha_inicio : m), x.fecha_inicio);
  const hasta = etapas.reduce((m, t) => (t.fecha_fin > m ? t.fecha_fin : m), x.fecha_fin);
  const rango = escalaPara(desde, hasta);

  const filas: FilaGantt[] = [
    {
      id: x.id,
      nombre: "Todo el proyecto",
      sub: `${dias(x.fecha_inicio, x.fecha_fin)} días`,
      principal: true,
      // La barra del proyecto se arma con sus fases, cada una con su color (atrasado: rojo)
      barras: etapas.length && !atrasado
        ? etapas.map((t, i) => ({ desde: t.fecha_inicio, hasta: t.fecha_fin, tono: "brand" as Tono, color: colorFase(t.nombre, i), avance: t.avance, texto: `${t.nombre}: ${t.avance} %` }))
        : [{ desde: x.fecha_inicio, hasta: x.fecha_fin, tono: atrasado ? "bad" : termino ? "ok" : "brand", avance: total, texto: `${x.nombre}: ${total} % · ${fecha(x.fecha_inicio)} – ${fecha(x.fecha_fin)}` }],
      banderas: [{ fecha: x.fecha_fin, tono: termino ? "ok" : "bad", hueca: !termino, texto: `Entrega: ${fecha(x.fecha_fin)}` }],
      lado: <Lado tono={atrasado ? "bad" : "brand"} fuerte={`${total} %`} sub={estado} />,
    },
    ...etapas.map((t, i): FilaGantt => {
      const hecha = t.avance >= 100;
      const tarde = !hecha && hoy > t.fecha_fin;
      const enCurso = !hecha && t.id === actual?.id;
      const tono: Tono = hecha ? "ok" : tarde ? "bad" : enCurso ? "brand" : "gris";
      // Cada fase con su color; atrasada, en rojo
      const color = tarde ? undefined : colorFase(t.nombre, i);
      const n = dias(t.fecha_inicio, t.fecha_fin);
      return {
        id: t.id,
        nombre: t.nombre,
        sub: `${diaMes(t.fecha_inicio)} – ${diaMes(t.fecha_fin)} · ${n} ${n === 1 ? "día" : "días"}`,
        principal: false,
        barras: [{ desde: t.fecha_inicio, hasta: t.fecha_fin, tono, color, avance: t.avance, texto: `${t.nombre}: ${t.avance} % · ${t.responsable}` }],
        banderas: hecha ? [{ fecha: t.fecha_fin, tono: "ok", texto: `${t.nombre}: terminada` }] : [],
        lado: <Lado tono={tono} color={tono === "gris" || tarde ? undefined : color} fuerte={`${t.avance} %`} sub={hecha ? "Terminada" : tarde ? "Atrasada" : enCurso ? "Aquí estamos" : "Por empezar"} />,
      };
    }),
  ];

  return (
    <Card className="overflow-hidden">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 hover:bg-tint [&::-webkit-details-marker]:hidden">
          <ChevronDown className="h-5 w-5 text-muted transition group-open:rotate-180" aria-hidden />
          <span className="min-w-[180px] flex-1">
            <span className="block text-[16px] font-semibold text-ink">{x.nombre}</span>
            <span className="block text-[12.5px] text-muted">
              {x.responsable} · {fecha(x.fecha_inicio)} – {fecha(x.fecha_fin)}
            </span>
            {x.enlace && (
              <a href={x.enlace} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand hover:underline">
                Abrir proyecto <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </span>
          <span className="w-[200px]">
            <span className="block text-[12.5px] text-muted">{actual ? `Fase actual: ${actual.nombre}` : termino ? "Todas las fases terminadas" : "Sin fases"}</span>
            <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-line-2" role="img" aria-label={`Avance: ${total} %`}>
              <span className={cx("block h-full rounded-full", atrasado ? "bg-bad" : termino && "bg-ok")} style={{ width: `${total}%`, background: atrasado || termino ? undefined : colorFase(actual?.nombre) }} />
            </span>
          </span>
          <span className="w-[130px] text-right">
            <span className="block text-[20px] font-bold tabular text-ink">{total} %</span>
            <span className={cx("block text-[12px]", atrasado ? "text-bad" : "text-muted")}>{estado}</span>
          </span>
        </summary>
        <div className="border-t border-line-2">
          {x.enlace && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-2 bg-tint px-5 py-2.5">
              <span className="truncate text-[12.5px] text-muted">{x.enlace.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "")}</span>
              <a href={x.enlace} target="_blank" rel="noreferrer" className={btnSm.secondary}>
                <ExternalLink className="h-4 w-4" /> Abrir proyecto
              </a>
            </div>
          )}
          <Gantt {...rango} hoy={hoy} filas={filas} titulo={{ dia: "Por día", semana: "Por semana", mes: "Por mes" }[rango.escala]} ladoTitulo="Avance" />
          <LeyendaGantt
            items={[
              ...LEYENDA_FASES.map((x) => ({ tono: "brand" as Tono, tipo: "barra" as const, texto: x.texto, color: x.color })),
              { tono: "bad", tipo: "barra", texto: "Atrasado" },
              { tono: "ok", tipo: "bandera", texto: "Fase terminada" },
              { tono: "bad", tipo: "hueca", texto: "Fecha de entrega" },
            ]}
          />
        </div>
      </details>
    </Card>
  );
}
