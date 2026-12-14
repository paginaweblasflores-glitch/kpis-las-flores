import Link from "next/link";
import { notFound } from "next/navigation";
import { Bell, CalendarCheck, CalendarPlus, ChevronLeft, ChevronRight, Flag, Repeat, Trash2 } from "lucide-react";
import { db } from "@/lib/supabase";
import { vencimientosA } from "@/lib/diario";
import { SLUG, contextoInocuidad } from "@/lib/inocuidad/servidor";
import { AVISOS, CATEGORIAS, DIAS, conInformeSemanal, diaSemana, fechasDe, idInformeSemanal, terminada, textoFrecuencia, type Actividad, type EstadoActividad } from "@/lib/inocuidad/cronograma";
import { periodoTexto } from "@/lib/inocuidad/core";
import { PageHeader, Panel, Vacio } from "@/components/gc/ui";
import { BotonFila, FormAccion } from "@/components/gc/form-accion";
import { SelectAuto } from "@/components/gc/select-auto";
import { cn, diasEntre, domingoDe, fecha, finDeMes, lunesDe, nombreMes, sumarDias, sumarMeses } from "@/lib/gc";
import { cambiarAvisoActividad, crearActividad, quitarActividad } from "../acciones-inocuidad";
import { CamposFrecuencia } from "./campos-frecuencia";
import { ListaEventos, type Evento } from "./lista-eventos";

export const metadata = { title: "Cronograma mensual" };

const PUNTO: Record<EstadoActividad, string> = { pendiente: "bg-brand-500", cumplida: "bg-ok", no_cumplida: "bg-bad", anulada: "bg-dusty" };

const LEYENDA = [
  ["bg-brand-500", "Por hacer"],
  ["bg-ok", "Cumplida"],
  ["bg-bad", "No cumplida"],
  ["bg-warn", "Vencimiento"],
];

export default async function CronogramaMensual({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ mes?: string; dia?: string }> }) {
  if ((await params).slug !== SLUG) notFound();
  const ctx = await contextoInocuidad();
  const { hoy, escribir } = ctx;
  const sp = await searchParams;
  const mesHoy = hoy.slice(0, 7);
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes ?? "") ? sp.mes! : mesHoy;
  const esMesActual = mes === mesHoy;
  const inicio = `${mes}-01`;
  const fin = finDeMes(mes);
  // La cuadrícula va de lunes a domingo, con los días vecinos del mes anterior y siguiente
  const desdeGrilla = lunesDe(inicio);
  const hastaGrilla = domingoDe(lunesDe(fin));
  const hace30 = sumarDias(hoy, -30);
  const desde = esMesActual && hace30 < desdeGrilla ? hace30 : desdeGrilla;
  // Día elegido en el calendario: se ve su detalle y precarga la fecha del formulario
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(sp.dia ?? "") && sp.dia! >= inicio && sp.dia! <= fin ? sp.dia! : null;

  const s = db();
  const iv = ctx.indicadores.vencimientos;
  const [acts, regs, hojas, primera, movs, entregas] = await Promise.all([
    s.from("inocuidad_actividad").select("id, nombre, descripcion, categoria, frecuencia, dias_semana, dia_mes, fecha_inicio, fecha_fin, hora, dias_aviso").eq("empresa_id", ctx.empresa.id).eq("activo", true).order("nombre"),
    s.from("inocuidad_actividad_registro").select("actividad_id, fecha, estado, actividad:inocuidad_actividad!inner(empresa_id)").eq("actividad.empresa_id", ctx.empresa.id).gte("fecha", desde).lte("fecha", hastaGrilla),
    s.from("inocuidad_inspeccion").select("id, semana_inicio, desde, fecha_inspeccion, completa").eq("empresa_id", ctx.empresa.id).gte("semana_inicio", lunesDe(desde)).lte("semana_inicio", hastaGrilla),
    s.from("inocuidad_inspeccion").select("semana_inicio").eq("empresa_id", ctx.empresa.id).order("semana_inicio").limit(1).maybeSingle(),
    iv ? s.from("movimientos").select("fecha, tipo, valores").eq("indicador_id", iv.id).eq("empresa_id", ctx.empresa.id) : Promise.resolve({ data: [] }),
    s.from("inocuidad_uniforme_entrega").select("mozo_id, vence, mozo:inocuidad_mozo!inner(activo)").eq("empresa_id", ctx.empresa.id).eq("mozo.activo", true),
  ]);
  const actividades = conInformeSemanal((acts.data ?? []) as Actividad[], ctx.empresa.id);
  const idInforme = idInformeSemanal(ctx.empresa.id);
  const estadoDe = new Map((regs.data ?? []).map((r) => [`${r.actividad_id}|${r.fecha}`, r.estado as EstadoActividad]));

  const eventos: Evento[] = [];
  for (const a of actividades)
    for (const f of fechasDe(a, desde, hastaGrilla))
      eventos.push({ clave: `${a.id}|${f}`, fecha: f, nombre: a.nombre, detalle: a.id === idInforme ? "Descarga el informe semanal en Reportes" : CATEGORIAS[a.categoria], hora: a.hora?.slice(0, 5) ?? null, estado: estadoDe.get(`${a.id}|${f}`) ?? "pendiente", actividad: a.id, href: a.id === idInforme ? "/reportes#informe" : undefined });

  // Inspección semanal: el día en que se hizo o, si falta, el domingo en que cierra la semana.
  // Las semanas anteriores a la primera hoja no cuentan: aún no se llevaba aquí.
  const lunesHoy = lunesDe(hoy);
  const primeraSemana = primera.data && primera.data.semana_inicio < lunesHoy ? (primera.data.semana_inicio as string) : lunesHoy;
  for (let l = lunesDe(desde); l <= hastaGrilla; l = sumarDias(l, 7)) {
    const h = (hojas.data ?? []).find((x) => x.semana_inicio === l);
    if (!h && l < primeraSemana) continue;
    const cierre = domingoDe(l);
    eventos.push({
      clave: `inspeccion|${l}`,
      fecha: h?.completa ? h.fecha_inspeccion : cierre,
      nombre: "Inspección semanal",
      detalle: h ? `Del ${periodoTexto(h.desde ?? l, h.fecha_inspeccion)}` : `Semana del ${periodoTexto(l, cierre)}`,
      hora: null,
      estado: h?.completa ? "cumplida" : cierre < hoy ? "no_cumplida" : "pendiente",
      href: h ? `/areas/${SLUG}/inspeccion/${h.id}` : escribir && l <= hoy ? `/areas/${SLUG}/inspeccion/nueva?semana=${l}` : `/areas/${SLUG}/inspeccion`,
    });
  }

  // Vencimientos (ITSE, fumigación, extintores…) y uniformes por renovar que caen en estos días
  if (iv?.captura?.items)
    for (const v of vencimientosA(iv.captura.items, movs.data ?? [], hoy))
      if (v.vence && v.vence >= desdeGrilla && v.vence <= hastaGrilla)
        eventos.push({ clave: `vence|${v.id}`, fecha: v.vence, nombre: `Vence: ${v.nombre}`, detalle: "Cronograma de vencimientos", hora: null, estado: "pendiente", href: `/cronograma/${SLUG}`, vence: true });
  const ultima = new Map<string, string>();
  for (const e of entregas.data ?? []) if ((ultima.get(e.mozo_id) ?? "") < e.vence) ultima.set(e.mozo_id, e.vence);
  const uniformes = new Map<string, number>();
  for (const v of ultima.values()) if (v >= desdeGrilla && v <= hastaGrilla) uniformes.set(v, (uniformes.get(v) ?? 0) + 1);
  for (const [f, n] of uniformes)
    eventos.push({ clave: `uniforme|${f}`, fecha: f, nombre: `Renovar ${n} ${n === 1 ? "uniforme" : "uniformes"}`, detalle: "Uniformes", hora: null, estado: "pendiente", href: `/areas/${SLUG}/uniformes`, vence: true });

  eventos.sort((a, b) => a.fecha.localeCompare(b.fecha) || Number(b.vence ?? false) - Number(a.vence ?? false) || (a.hora ?? "99").localeCompare(b.hora ?? "99") || a.nombre.localeCompare(b.nombre));
  const agrupar = (l: Evento[]) => {
    const m = new Map<string, Evento[]>();
    for (const e of l) m.set(e.fecha, [...(m.get(e.fecha) ?? []), e]);
    return m;
  };
  const enGrilla = agrupar(eventos);
  const atrasadas = esMesActual ? eventos.filter((e) => e.fecha < hoy && e.estado === "pendiente" && e.actividad) : [];
  const delMes = eventos.filter((e) => e.fecha >= inicio && e.fecha <= fin);
  const lista = dia ? delMes.filter((e) => e.fecha === dia) : esMesActual ? delMes.filter((e) => e.fecha >= hoy) : delMes;
  const porDia = agrupar(lista);
  const semanas = Array.from({ length: (diasEntre(desdeGrilla, hastaGrilla) + 1) / 7 }, (_, i) => Array.from({ length: 7 }, (_, d) => sumarDias(desdeGrilla, i * 7 + d)));
  const cumplidas = delMes.filter((e) => e.estado === "cumplida").length;
  const vigentes = actividades.filter((a) => !terminada(a, hoy));

  return (
    <>
      <PageHeader
        titulo="Cronograma mensual"
        subtitulo={`Lo que Inocuidad tiene que hacer en ${ctx.empresa.nombre} en ${nombreMes(mes)}: ${delMes.length} ${delMes.length === 1 ? "actividad" : "actividades"}, ${cumplidas} ${cumplidas === 1 ? "cumplida" : "cumplidas"}.`}
      >
        <nav aria-label="Mes" className="flex items-center gap-1">
          <Link href={`?mes=${sumarMeses(mes, -1)}`} className="btn-ghost h-9 w-9 px-0" aria-label="Mes anterior">
            <ChevronLeft className="size-4" />
          </Link>
          <span className="min-w-[132px] text-center text-[14px] font-semibold capitalize">{nombreMes(mes)}</span>
          <Link href={`?mes=${sumarMeses(mes, 1)}`} className="btn-ghost h-9 w-9 px-0" aria-label="Mes siguiente">
            <ChevronRight className="size-4" />
          </Link>
          {!esMesActual && (
            <Link href="?" className="btn-ghost ml-1 h-9">
              Hoy
            </Link>
          )}
        </nav>
      </PageHeader>

      {/* Calendario del mes. En celular cada día muestra puntos; al tocarlo se ve su detalle abajo */}
      <section className="card mb-5 overflow-hidden" aria-label={`Calendario de ${nombreMes(mes)}`}>
        <div className="grid grid-cols-7 border-b border-line bg-card-2/60">
          {DIAS.map((d) => (
            <p key={d} className="px-1 py-2 text-center text-[12px] font-semibold text-muted md:px-2.5 md:text-left">
              {d}
            </p>
          ))}
        </div>
        {semanas.map((semana) => (
          <div key={semana[0]} className="grid grid-cols-7 border-b border-line last:border-b-0">
            {semana.map((d) => {
              const items = enGrilla.get(d) ?? [];
              const fuera = d.slice(0, 7) !== mes;
              const visibles = items.length > 3 ? items.slice(0, 2) : items;
              return (
                <Link
                  key={d}
                  href={`?mes=${d.slice(0, 7)}&dia=${d}#dia`}
                  aria-label={`${fecha(d)}: ${items.length ? items.map((e) => e.nombre).join(", ") : "sin actividades"}`}
                  aria-current={d === hoy ? "date" : undefined}
                  className={cn(
                    "block min-h-[54px] min-w-0 border-l border-line p-1 transition-colors first:border-l-0 hover:bg-brand-50/50 md:min-h-[104px] md:p-1.5",
                    fuera && "bg-card-2/40",
                    d === hoy && "bg-brand-50/60",
                    d === dia && "shadow-[inset_0_0_0_2px_var(--color-brand-500)]",
                  )}
                >
                  <span className={cn("tabular mb-1 inline-grid h-6 min-w-6 place-items-center text-[12px]", fuera ? "text-subtle" : "text-muted", d === hoy && "rounded-full bg-brand-500 font-semibold text-white")}>
                    {Number(d.slice(8))}
                  </span>
                  <span className="flex flex-wrap gap-0.5 px-1 md:hidden">
                    {items.slice(0, 4).map((e) => (
                      <span key={e.clave} className={cn("size-1.5 rounded-full", e.vence ? "bg-warn" : PUNTO[e.estado])} />
                    ))}
                  </span>
                  <span className="hidden space-y-0.5 md:block">
                    {visibles.map((e) =>
                      e.vence ? (
                        <span key={e.clave} title={e.nombre} className={cn("flex items-center gap-1 rounded-[4px] px-1 py-0.5 text-[11.5px] font-medium", d < hoy ? "bg-bad/10 text-bad" : "bg-warn/10 text-warn")}>
                          <Flag className="size-3 shrink-0" />
                          <span className="truncate">{e.nombre.replace("Vence: ", "")}</span>
                        </span>
                      ) : (
                        <span key={e.clave} title={e.nombre} className="flex items-start gap-1 px-1 text-[11.5px] leading-[1.3]">
                          <span className={cn("mt-[5px] size-1.5 shrink-0 rounded-full", PUNTO[e.estado])} />
                          <span className={cn("line-clamp-2 min-w-0 break-words", e.estado === "cumplida" ? "text-subtle line-through decoration-line-strong" : "text-ink")}>{e.nombre}</span>
                        </span>
                      ),
                    )}
                    {items.length > visibles.length && <span className="block px-1 text-[11px] text-subtle">+{items.length - visibles.length} más</span>}
                  </span>
                </Link>
              );
            })}
          </div>
        ))}
        <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-[12px] text-muted">
          {LEYENDA.map(([c, t]) => (
            <span key={t} className="inline-flex items-center gap-1.5">
              <span className={cn("size-2 rounded-full", c)} />
              {t}
            </span>
          ))}
        </p>
      </section>

      <div className={escribir ? "grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]" : ""}>
        <div className="min-w-0 space-y-5">
          {atrasadas.length > 0 && !dia && (
            <Panel titulo="Pendientes de días anteriores" cuenta={atrasadas.length} className="ring-1 ring-bad/20">
              <ListaEventos items={atrasadas} escribir={escribir} hoy={hoy} mostrarFecha />
            </Panel>
          )}

          <div id="dia" className="scroll-mt-20">
            <Panel
              titulo={dia ? `${DIAS[diaSemana(dia) - 1]} ${fecha(dia)}` : esMesActual ? "Lo que falta este mes" : `Día por día · ${nombreMes(mes)}`}
              cuenta={lista.length}
              accion={
                dia ? (
                  <Link href={`?mes=${mes}`} className="text-[12.5px] font-medium text-brand-texto hover:underline">
                    Ver todo el mes
                  </Link>
                ) : undefined
              }
            >
              {porDia.size ? (
                <div className="divide-y divide-line">
                  {[...porDia].map(([d, items]) => (
                    <div key={d}>
                      {!dia && (
                        <p className={cn("flex items-center gap-2 border-b border-line bg-card-2/50 px-5 py-2 text-[12px] font-medium", d === hoy ? "text-ink" : "text-muted")}>
                          {d === hoy && <span className="rounded bg-brand-500 px-1.5 py-px text-[11px] font-semibold text-white">Hoy</span>}
                          {d === sumarDias(hoy, 1) && <span className="rounded bg-brand-50 px-1.5 py-px text-[11px] font-semibold text-brand-texto">Mañana</span>}
                          {DIAS[diaSemana(d) - 1]} {fecha(d)}
                        </p>
                      )}
                      <ListaEventos items={items} escribir={escribir} hoy={hoy} />
                    </div>
                  ))}
                </div>
              ) : (
                <Vacio
                  icono={CalendarCheck}
                  titulo={dia ? "Nada programado este día" : esMesActual ? "Nada más por hacer este mes" : "Nada programado en este mes"}
                  texto={escribir ? "Programa una actividad con el formulario. El calendario marca sus fechas y la campanita te avisa." : "Inocuidad programará las actividades."}
                />
              )}
            </Panel>
          </div>

          <Panel titulo="Actividades programadas" cuenta={vigentes.length}>
            {acts.error ? (
              <p className="px-5 py-4 text-[13px] text-bad">No se pudieron leer las actividades. Recarga la página.</p>
            ) : vigentes.length ? (
              <ul className="divide-y divide-line">
                {vigentes.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-md bg-card-2 text-muted">
                      <Repeat className="size-4" />
                    </span>
                    <div className="min-w-[180px] flex-1">
                      <p className="text-[13.5px] font-medium">{a.nombre}</p>
                      <p className="text-[12px] text-subtle">
                        {a.id === idInforme ? "Siempre" : CATEGORIAS[a.categoria]} · {textoFrecuencia(a)}
                        {a.frecuencia === "unica" ? `, ${fecha(a.fecha_inicio)}` : a.fecha_fin ? ` hasta el ${fecha(a.fecha_fin)}` : ""}
                        {a.hora ? ` · ${a.hora.slice(0, 5)}` : ""}
                      </p>
                    </div>
                    <span className="flex items-center gap-1.5 text-[12px] text-subtle">
                      <Bell className="size-3.5" aria-hidden />
                      {escribir ? (
                        <SelectAuto action={cambiarAvisoActividad} campos={{ id: a.id }} valor={String(a.dias_aviso)} opciones={AVISOS} etiqueta={`Aviso de ${a.nombre}`} />
                      ) : (
                        AVISOS.find((o) => o.valor === String(a.dias_aviso))?.texto
                      )}
                    </span>
                    {escribir && a.id !== idInforme && (
                      <BotonFila action={quitarActividad} campos={{ id: a.id }} title={`Dejar de programar «${a.nombre}»`} className="w-7 justify-center px-0 text-subtle hover:bg-bad/5 hover:text-bad">
                        <Trash2 className="size-3.5" />
                      </BotonFila>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Vacio icono={Repeat} titulo="Sin actividades programadas" texto="Por ejemplo: reunión con jefaturas o limpieza profunda. La inspección semanal y los vencimientos ya salen solos." />
            )}
          </Panel>
        </div>

        {escribir && (
          <Panel titulo="Programar actividad" className="xl:sticky xl:top-20">
            <FormAccion action={crearActividad} boton="Programar" icono={<CalendarPlus className="size-4" />} className="p-5">
              <div>
                <label className="label" htmlFor="nombre">
                  Actividad
                </label>
                <input id="nombre" name="nombre" required minLength={3} maxLength={160} className="field" placeholder="Reunión con jefaturas de cocina" />
              </div>
              <div>
                <label className="label" htmlFor="categoria">
                  Tipo
                </label>
                <select id="categoria" name="categoria" defaultValue="reunion" className="field">
                  {Object.entries(CATEGORIAS).map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <CamposFrecuencia key={dia ?? mes} fecha={dia ?? (esMesActual ? hoy : inicio)} />
              <div>
                <label className="label" htmlFor="dias_aviso">
                  Avisarme en la campanita
                </label>
                <select id="dias_aviso" name="dias_aviso" defaultValue="1" className="field">
                  {AVISOS.map((o) => (
                    <option key={o.valor} value={o.valor}>
                      {o.texto}
                    </option>
                  ))}
                </select>
              </div>
            </FormAccion>
          </Panel>
        )}
      </div>
    </>
  );
}
