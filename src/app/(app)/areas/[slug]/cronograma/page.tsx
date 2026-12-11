import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Check, ChevronLeft, ChevronRight, ClipboardCheck, Plus, Trash2, X } from "lucide-react";
import { db } from "@/lib/supabase";
import { SLUG, contextoInocuidad } from "@/lib/inocuidad/servidor";
import { CATEGORIAS, DIAS, fechasDe, textoFrecuencia, type Actividad } from "@/lib/inocuidad/cronograma";
import { lunesDe } from "@/lib/inocuidad/core";
import { vencimientosA } from "@/lib/diario";
import { Metricas, PageHeader, Panel, Vacio } from "@/components/gc/ui";
import { BotonFila, FormAccion } from "@/components/gc/form-accion";
import { cn, domingoDe, fechaCorta, finDeMes, nombreMes, sumarDias, sumarMeses } from "@/lib/gc";
import { crearActividad, marcarActividad, quitarActividad } from "../acciones-inocuidad";

export const metadata = { title: "Cronograma" };

type Evento = {
  clave: string;
  fecha: string;
  titulo: string;
  tipo: "actividad" | "inspeccion" | "vencimiento";
  detalle?: string;
  estado: "cumplida" | "no_cumplida" | "anulada" | "pendiente";
  actividad?: string;
  href?: string;
};

const ESTADO = {
  cumplida: { texto: "Cumplida", clase: "bg-ok/10 text-ok" },
  no_cumplida: { texto: "No cumplida", clase: "bg-bad/10 text-bad" },
  anulada: { texto: "Anulada", clase: "bg-card-2 text-muted line-through" },
  pendiente: { texto: "Pendiente", clase: "bg-warn/10 text-warn" },
} as const;

export default async function Cronograma({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ mes?: string }> }) {
  if ((await params).slug !== SLUG) notFound();
  const ctx = await contextoInocuidad();
  const sp = await searchParams;
  const mes = /^\d{4}-\d{2}$/.test(sp.mes ?? "") ? sp.mes! : ctx.hoy.slice(0, 7);
  const desde = `${mes}-01`;
  const hasta = finDeMes(mes);
  const s = db();
  const iv = ctx.indicadores.vencimientos;

  const [{ data: acts, error }, { data: regs }, { data: hojas }, { data: movsV }] = await Promise.all([
    s.from("inocuidad_actividad").select("id, nombre, descripcion, categoria, frecuencia, dias_semana, dia_mes, fecha_inicio, fecha_fin, hora, dias_aviso").eq("empresa_id", ctx.empresa.id).eq("activo", true).order("nombre"),
    s.from("inocuidad_actividad_registro").select("actividad_id, fecha, estado").gte("fecha", desde).lte("fecha", hasta),
    s.from("inocuidad_inspeccion").select("id, semana_inicio, completa").eq("empresa_id", ctx.empresa.id).gte("semana_inicio", sumarDias(desde, -6)).lte("semana_inicio", hasta),
    iv ? s.from("movimientos").select("fecha, tipo, valores").eq("indicador_id", iv.id).eq("empresa_id", ctx.empresa.id) : Promise.resolve({ data: [] }),
  ]);
  const actividades = (acts ?? []) as Actividad[];
  const estadoDe = new Map((regs ?? []).map((r) => [`${r.actividad_id}|${r.fecha}`, r.estado as Evento["estado"]]));

  const eventos: Evento[] = [];
  for (const a of actividades)
    for (const f of fechasDe(a, desde, hasta))
      eventos.push({
        clave: `${a.id}|${f}`,
        fecha: f,
        titulo: a.nombre,
        tipo: "actividad",
        detalle: [CATEGORIAS[a.categoria], a.hora?.slice(0, 5)].filter(Boolean).join(" · "),
        estado: estadoDe.get(`${a.id}|${f}`) ?? "pendiente",
        actividad: a.id,
      });

  // Inspección semanal: una por semana; se muestra el domingo, cuando vence la hoja
  for (let l = lunesDe(desde); l <= hasta; l = sumarDias(l, 7)) {
    const dom = domingoDe(l);
    if (dom < desde) continue;
    const h = (hojas ?? []).find((x) => x.semana_inicio === l);
    eventos.push({
      clave: `insp|${l}`,
      fecha: dom > hasta ? hasta : dom,
      titulo: "Inspección semanal",
      tipo: "inspeccion",
      detalle: `Semana del ${fechaCorta(l)}`,
      estado: h?.completa ? "cumplida" : dom < ctx.hoy ? "no_cumplida" : "pendiente",
      href: h ? `/areas/${SLUG}/inspeccion/${h.id}` : ctx.escribir ? `/areas/${SLUG}/inspeccion/nueva?semana=${l}` : undefined,
    });
  }

  // Vencimientos que caen en el mes
  if (iv?.captura?.items)
    for (const v of vencimientosA(iv.captura.items, movsV ?? [], ctx.hoy))
      if (v.vence && v.vence >= desde && v.vence <= hasta)
        eventos.push({ clave: `venc|${v.id}`, fecha: v.vence, titulo: `Vence: ${v.nombre}`, tipo: "vencimiento", estado: v.vence < ctx.hoy ? "no_cumplida" : "pendiente", href: `/areas/${SLUG}/vencimientos` });

  eventos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.titulo.localeCompare(b.titulo));
  const porFecha = new Map<string, Evento[]>();
  for (const e of eventos) porFecha.set(e.fecha, [...(porFecha.get(e.fecha) ?? []), e]);
  const pasados = eventos.filter((e) => e.fecha <= ctx.hoy && e.estado !== "anulada");
  const base = `/areas/${SLUG}/cronograma`;

  return (
    <>
      <PageHeader titulo="Cronograma" subtitulo={`Actividades de Inocuidad en ${ctx.empresa.nombre}: inspecciones, reuniones, capacitaciones y vencimientos. La campanita avisa antes de cada una.`}>
        <div className="flex items-center gap-1">
          <Link href={`${base}?mes=${sumarMeses(mes, -1)}`} className="btn-ghost h-9 px-2" aria-label="Mes anterior">
            <ChevronLeft className="size-4" />
          </Link>
          <span className="min-w-[140px] text-center text-[13.5px] font-medium capitalize">{nombreMes(mes)}</span>
          <Link href={`${base}?mes=${sumarMeses(mes, 1)}`} className="btn-ghost h-9 px-2" aria-label="Mes siguiente">
            <ChevronRight className="size-4" />
          </Link>
        </div>
        <Link href={`/cronograma/${SLUG}`} className="btn-ghost">
          <CalendarDays className="size-4" />
          Cronograma anual
        </Link>
      </PageHeader>

      <div className="mb-5">
        <Metricas
          items={[
            { titulo: "En el mes", valor: eventos.length, detalle: "Actividades, inspecciones y vencimientos" },
            { titulo: "Cumplidas", valor: eventos.filter((e) => e.estado === "cumplida").length, detalle: "Hasta hoy", estado: "ok" },
            { titulo: "Pendientes", valor: eventos.filter((e) => e.estado === "pendiente").length, detalle: "Por hacer o por marcar" },
            { titulo: "No cumplidas", valor: pasados.filter((e) => e.estado === "no_cumplida").length, detalle: "Ya pasó la fecha", estado: pasados.some((e) => e.estado === "no_cumplida") ? "mal" : null },
          ]}
        />
      </div>

      <div className={ctx.escribir ? "grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]" : ""}>
        <div className="min-w-0 space-y-5">
          <Panel titulo={`Agenda de ${nombreMes(mes)}`} cuenta={eventos.length}>
            {eventos.length ? (
              <ul className="divide-y divide-line">
                {[...porFecha].map(([f, lista]) => (
                  <li key={f} className={cn("grid gap-3 px-5 py-3 sm:grid-cols-[120px_minmax(0,1fr)]", f === ctx.hoy && "bg-brand-50/60")}>
                    <div className="text-[12.5px]">
                      <p className="font-medium text-ink">{fechaCorta(f)}</p>
                      <p className="text-subtle">{f === ctx.hoy ? "Hoy" : DIAS[(new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7]}</p>
                    </div>
                    <ul className="space-y-2">
                      {lista.map((e) => {
                        const est = ESTADO[e.estado];
                        return (
                          <li key={e.clave} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                            <span className={cn("size-2 shrink-0 rounded-full", e.tipo === "inspeccion" ? "bg-brand-500" : e.tipo === "vencimiento" ? "bg-warn" : "bg-info")} aria-hidden />
                            <div className="min-w-[180px] flex-1">
                              {e.href ? (
                                <Link href={e.href} className="text-[13.5px] font-medium hover:text-brand-texto">
                                  {e.titulo}
                                </Link>
                              ) : (
                                <p className="text-[13.5px] font-medium">{e.titulo}</p>
                              )}
                              {e.detalle && <p className="text-[12px] text-subtle">{e.detalle}</p>}
                            </div>
                            <span className={cn("inline-flex h-6 items-center rounded-md px-2 text-[12px] font-medium", est.clase)}>{est.texto}</span>
                            {ctx.escribir && e.actividad && f <= ctx.hoy && (
                              <div className="flex gap-1">
                                {e.estado !== "cumplida" && (
                                  <BotonFila action={marcarActividad} campos={{ id: e.actividad, fecha: f, valor: "cumplida" }} title="Marcar cumplida" className="h-7 px-2 text-ok">
                                    <Check className="size-3.5" />
                                  </BotonFila>
                                )}
                                {e.estado !== "no_cumplida" && (
                                  <BotonFila action={marcarActividad} campos={{ id: e.actividad, fecha: f, valor: "no_cumplida" }} title="Marcar no cumplida" className="h-7 px-2 text-bad">
                                    <X className="size-3.5" />
                                  </BotonFila>
                                )}
                                {e.estado !== "pendiente" && (
                                  <BotonFila action={marcarActividad} campos={{ id: e.actividad, fecha: f, valor: "pendiente" }} title="Volver a pendiente" className="h-7 px-2 text-[12px]">
                                    Deshacer
                                  </BotonFila>
                                )}
                              </div>
                            )}
                            {e.tipo === "inspeccion" && e.href && ctx.escribir && e.estado !== "cumplida" && (
                              <Link href={e.href} className="inline-flex h-7 items-center gap-1 rounded-md border border-line-strong bg-card px-2.5 text-[12.5px] font-medium hover:border-brand-500 hover:text-brand-texto">
                                <ClipboardCheck className="size-3.5" />
                                Llenar
                              </Link>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
            ) : (
              <Vacio icono={CalendarDays} titulo="Nada programado este mes" texto="Programa reuniones, capacitaciones u otras tareas del área." />
            )}
          </Panel>

          <Panel titulo="Actividades programadas" cuenta={actividades.length}>
            {error ? (
              <p className="px-5 py-4 text-[13px] text-muted">Falta ejecutar database/23_inocuidad_cronograma.sql en Supabase.</p>
            ) : actividades.length ? (
              <ul className="divide-y divide-line">
                {actividades.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3">
                    <div className="min-w-[200px] flex-1">
                      <p className="text-[13.5px] font-medium">{a.nombre}</p>
                      <p className="text-[12px] text-subtle">
                        {CATEGORIAS[a.categoria]} · {textoFrecuencia(a)} · desde {fechaCorta(a.fecha_inicio)}
                        {a.fecha_fin ? ` hasta ${fechaCorta(a.fecha_fin)}` : ""} · aviso {a.dias_aviso} {a.dias_aviso === 1 ? "día" : "días"} antes
                      </p>
                    </div>
                    {ctx.escribir && (
                      <BotonFila action={quitarActividad} campos={{ id: a.id }} title="Dejar de programar" className="h-7 px-2 text-muted hover:text-bad">
                        <Trash2 className="size-3.5" />
                      </BotonFila>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-4 text-[13px] text-muted">Aún no hay actividades propias. La inspección semanal y los vencimientos ya aparecen solos.</p>
            )}
          </Panel>
        </div>

        {ctx.escribir && (
          <Panel titulo="Programar actividad" className="xl:sticky xl:top-20">
            <FormAccion action={crearActividad} boton="Programar" icono={<Plus className="size-4" />} className="space-y-4 p-5" borrador="inocuidad-actividad">
              <div>
                <label className="label" htmlFor="act-nombre">
                  Actividad
                </label>
                <input id="act-nombre" name="nombre" required minLength={3} maxLength={160} className="field" placeholder="Ej.: Reunión con jefes de cocina" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="act-cat">
                    Tipo
                  </label>
                  <select id="act-cat" name="categoria" className="field" defaultValue="reunion">
                    {Object.entries(CATEGORIAS).map(([v, t]) => (
                      <option key={v} value={v}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="act-frec">
                    Se repite
                  </label>
                  <select id="act-frec" name="frecuencia" className="field" defaultValue="unica">
                    <option value="unica">Una vez</option>
                    <option value="semanal">Cada semana</option>
                    <option value="mensual">Cada mes</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="act-ini">
                    Fecha (o inicio)
                  </label>
                  <input id="act-ini" name="fecha_inicio" type="date" required defaultValue={ctx.hoy} className="field" />
                </div>
                <div>
                  <label className="label" htmlFor="act-hora">
                    Hora <span className="font-normal text-subtle">(opcional)</span>
                  </label>
                  <input id="act-hora" name="hora" type="time" className="field" />
                </div>
              </div>
              <fieldset>
                <legend className="label">Días (si es semanal)</legend>
                <div className="flex flex-wrap gap-1.5">
                  {DIAS.map((d, i) => (
                    <label key={d} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-white px-2.5 text-[12.5px] has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-texto">
                      <input type="checkbox" name="dias_semana" value={i + 1} className="sr-only" />
                      {d}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="act-dia">
                    Día del mes <span className="font-normal text-subtle">(si es mensual)</span>
                  </label>
                  <input id="act-dia" name="dia_mes" type="number" min={1} max={31} className="field" />
                </div>
                <div>
                  <label className="label" htmlFor="act-fin">
                    Hasta <span className="font-normal text-subtle">(opcional)</span>
                  </label>
                  <input id="act-fin" name="fecha_fin" type="date" className="field" />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="act-aviso">
                  Avisar antes
                </label>
                <select id="act-aviso" name="dias_aviso" className="field" defaultValue="1">
                  {[0, 1, 2, 3, 7, 15, 30].map((n) => (
                    <option key={n} value={n}>
                      {n === 0 ? "El mismo día" : `${n} ${n === 1 ? "día" : "días"} antes`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="act-desc">
                  Detalle <span className="font-normal text-subtle">(opcional)</span>
                </label>
                <textarea id="act-desc" name="descripcion" rows={2} maxLength={1000} className="field h-auto py-2" />
              </div>
            </FormAccion>
          </Panel>
        )}
      </div>
    </>
  );
}
