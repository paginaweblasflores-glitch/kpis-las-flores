import { RevisionEstado } from "@/components/revision-estado";
import { comentariosDe, type Comentario } from "@/lib/comentarios";
import { estadosRevision } from "@/lib/revision";
import { Conversacion } from "./conversacion";
import Link from "next/link";
import { CalendarRange, ClipboardPen, Download, UserCheck } from "lucide-react";
import { db } from "@/lib/supabase";
import { agregar, clavePrecio, claveRed, nombreUnidad, unidadPrecio, claveTipo, preciosEn, hoyLima, itemsDe, paraEmpresa, partesFecha, plural, principalDe, totalLinea, usaHistorial } from "@/lib/diario";
import { TablaConteo } from "@/components/tabla-conteo";
import { CronogramaVencimientos, PlanAnual } from "@/components/cronograma";
import { fmtFecha, fmtNumero } from "@/lib/format";
import { param, parteDeRango, type SearchParams } from "@/lib/periodo";
import { GraficoDiario, type Serie } from "@/components/charts";
import { COLOR_UNICO, colorSerie } from "@/lib/paleta";
import { EvidenciaEnlaces, firmarEvidencias } from "@/components/evidencia";
import { BotonPdf, RangoFechas } from "@/components/rango-fechas";
import { Card, EmpresaChip, PageHeader, btn, btnSm, cx } from "@/components/ui";
import type { Area, Empresa, Indicador, ItemLinea, Movimiento, UnidadIndicador } from "@/lib/types";

const COLUMNAS = "id, empresa_id, area_id, indicador_id, fecha, fecha_hasta, tipo, valores, lineas, detalle, evidencia, creado_por, creado_en";
/** Paleta profesional: cada indicador del área con su color (cian, naranja, verde, violeta, guinda, azul acero) */

/** Colores de marca de cada red social */
/** Colores propios de cada red social (definidos por el área: no cambian) */
const COLORES_REDES: Record<string, string> = { facebook: "#1877f2", instagram: "#ec4899", tiktok: "#111111" };
const colorDe = (key: string, index: number) => COLORES_REDES[key] ?? colorSerie(index);
const fechaValida = (x: string | undefined) => (x && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : null);

const fechaCorta = (f: string) => {
  const { anio, mes, dia } = partesFecha(f);
  return new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(anio, mes - 1, dia)));
};
const fechaLarga = (f: string) => {
  const { anio, mes, dia } = partesFecha(f);
  return new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(anio, mes - 1, dia)));
};

/** Indicadores de un área con registro diario: rango de fechas, tendencia por día y detalle. */
export async function AreaDiaria({
  area,
  empresas,
  global,
  indicadores,
  sp,
  puedeRegistrar,
  arriba,
  anual = false,
  gerencia = false,
  propia = false,
  responsable = null,
}: {
  area: Area;
  empresas: Empresa[];
  global: boolean;
  indicadores: Indicador[];
  sp: Awaited<SearchParams>;
  puedeRegistrar: boolean;
  /** Bloque propio del área, antes de los indicadores (Sistemas: proyectos) */
  arriba?: React.ReactNode;
  /** Gerencia y Administración: por defecto todo el año */
  anual?: boolean;
  /** Gerencia: solo Trimestre, Semestre y Año */
  gerencia?: boolean;
  /** Es el área del usuario: responde los comentarios de Gerencia */
  propia?: boolean;
  /** Responsable designado del área */
  responsable?: string | null;
}) {
  const hoy = hoyLima();
  let desde = fechaValida(param(sp, "desde")) ?? (anual ? `${hoy.slice(0, 4)}-01-01` : `${hoy.slice(0, 8)}01`);
  let hasta = fechaValida(param(sp, "hasta")) ?? hoy;
  if (hasta > hoy) hasta = hoy;
  if (desde > hasta) [desde, hasta] = [hasta, desde];
  const mesSeleccionado = param(sp, "vista") === "mes" && parteDeRango(desde, hasta, hoy, "mes")?.vista === "mes";

  const inds = indicadores.filter((i) => i.captura);
  const [{ data }, revisiones, comentarios] = await Promise.all([
    db()
      .from("movimientos")
      .select(COLUMNAS)
      .eq("area_id", area.id)
      .in("empresa_id", empresas.map((e) => e.id))
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false })
      .limit(5000),
    // El estado de validación se ve en la lista de registros de un solo negocio
    global ? null : estadosRevision(area.id, empresas.map((e) => e.id), desde, hasta),
    comentariosDe(area.id, empresas.map((e) => e.id)),
  ]);
  const movs = ((data ?? []) as Movimiento[]).map((m) => ({ ...m, revision: revisiones?.get(m.id) ?? null }));

  // Totales (CRM, seguidores): último registro ANTES del rango, para medir el crecimiento desde ahí
  const idsStock = inds.filter((i) => camposStock(i).length && i.calculo !== "rating").map((i) => i.id);
  const previos = new Map<string, Movimiento>();
  if (idsStock.length) {
    const { data: antes } = await db()
      .from("movimientos")
      .select(COLUMNAS)
      .eq("area_id", area.id)
      .eq("tipo", "registro")
      .in("empresa_id", empresas.map((e) => e.id))
      .in("indicador_id", idsStock)
      .lt("fecha", desde)
      .order("fecha", { ascending: false })
      .order("creado_en", { ascending: false })
      .limit(500);
    for (const m of (antes ?? []) as Movimiento[]) {
      const k = `${m.empresa_id}|${m.indicador_id}`;
      if (!previos.has(k)) previos.set(k, m);
    }
  }
  // Plan anual y vencimientos: se calculan con todo su historial hasta el final del rango
  const idsHistorial = inds.filter(usaHistorial).map((i) => i.id);
  let historial: Movimiento[] = [];
  if (idsHistorial.length) {
    const { data: todos } = await db()
      .from("movimientos")
      .select(COLUMNAS)
      .eq("area_id", area.id)
      .in("empresa_id", empresas.map((e) => e.id))
      .in("indicador_id", idsHistorial)
      .lte("fecha", hasta)
      .order("fecha", { ascending: false })
      .limit(5000);
    historial = (todos ?? []) as Movimiento[];
  }
  const periodo = { desde, hasta };
  const firmadas = global ? new Map<string, string>() : await firmarEvidencias(movs.map((m) => m.evidencia));

  const rango = desde === hasta ? fechaLarga(desde) : `${fechaLarga(desde)} – ${fechaLarga(hasta)}`;

  return (
    <div className="w-full">
      <PageHeader
        title={area.nombre}
        subtitle={
          <>
            <span className="font-semibold text-ink">{global ? "Toda la corporación" : empresas[0].nombre}</span> · {rango}
            <Responsable nombre={responsable} />
          </>
        }
      >
        <span className="no-print inline-flex flex-wrap gap-2">
          <BotonPdf className={btn.secondary} icono={<Download className="h-4 w-4" />} />
          {puedeRegistrar && (
            <Link href="/registrar" className={btn.primary}>
              <ClipboardPen className="h-4 w-4" /> Registrar datos
            </Link>
          )}
        </span>
      </PageHeader>

      <div className="no-print mb-6">
        <RangoFechas desde={desde} hasta={hasta} hoy={hoy} vistas={gerencia ? ["trimestre", "semestre", "anio"] : undefined} />
      </div>

      <div className="space-y-6">
        {arriba}
        {!inds.length && !arriba && <Card className="px-5 py-10 text-center text-[14px] text-muted">Esta área aún no tiene indicadores.</Card>}
        {inds.map((base) => {
          const ind = global ? base : paraEmpresa(base, empresas[0].id);
          const delInd = movs.filter((m) => m.indicador_id === ind.id);
          const hist = usaHistorial(ind) ? historial.filter((m) => m.indicador_id === ind.id) : null;
          return (
            <Card key={ind.id} className="overflow-hidden break-inside-avoid">
              <div className="border-b border-line-2 px-5 py-4">
                <h2 className="text-[16px] font-bold text-ink">{ind.nombre}</h2>
                <p className="mt-0.5 text-[13px] text-muted">{ind.resultado}</p>
              </div>
              {global ? (
                <ResumenGlobal ind={ind} empresas={empresas} movs={delInd} hist={hist} periodo={periodo} previos={previos} destino={`/areas/${area.slug}?desde=${desde}&hasta=${hasta}`} comentarios={comentarios?.filter((c) => c.indicador_id === ind.id) ?? null} comenta={gerencia} />
              ) : (
                <DetalleIndicador ind={ind} movs={delInd} hist={hist} periodo={periodo} previo={previos.get(`${empresas[0].id}|${ind.id}`) ?? null} mesSeleccionado={mesSeleccionado} firmadas={firmadas} color={COLOR_UNICO} />
              )}
              {!global && comentarios && (
                <Conversacion
                  key={`${empresas[0].id}-${param(sp, "indicador") === String(ind.id)}`}
                  indicadorId={ind.id}
                  empresaId={empresas[0].id}
                  area={area.nombre}
                  mensajes={comentarios.filter((c) => c.indicador_id === ind.id)}
                  soy={gerencia ? "gerencia" : propia ? "area" : "lector"}
                  abierta={param(sp, "indicador") === String(ind.id)}
                />
              )}
            </Card>
          );
        })}
      </div>
      {area.slug === "sistemas" && (
        <Link href="/cronograma/sistemas" className={cx(btn.secondary, "no-print mt-6")}>
          <CalendarRange className="h-4 w-4" /> Ver diagrama de Gantt de proyectos
        </Link>
      )}
      <p className="mt-6 hidden text-[12px] text-muted print:block">
        KPIs Las Flores · {area.nombre} · {rango}
      </p>
    </div>
  );
}

/* --------------------------------------------------------------------- */

const registrosDe = (movs: Movimiento[]) => movs.filter((m) => m.tipo === "registro");

/** Campos principales que se registran como total (CRM, seguidores): se comparan con el registro anterior. */
const camposStock = (ind: Indicador) => (ind.captura?.campos ?? []).filter((c) => c.agrega === "ultimo" && !ind.campos.find((x) => x.key === c.key)?.extra);

type Periodo = { desde: string; hasta: string };

/** Evidencia de una fila; la de un registro anterior a la evidencia por fila sale en la primera. */
function evidenciaDe(ind: Indicador, m: Movimiento, x: ItemLinea, i: number) {
  if (!ind.captura?.items?.evidencia) return null;
  if (x.evidencia) return x.evidencia.join("\n") || null;
  return i === 0 ? m.evidencia : null;
}

/** Resumen del rango: valor principal y datos de apoyo. */
function resumenRango(ind: Indicador, movs: Movimiento[], previo: Movimiento | null, hist: Movimiento[] | null, periodo: Periodo) {
  const cap = ind.captura!;
  const regs = registrosDe(movs);
  const agg = agregar(ind, hist ?? movs, periodo);
  let principal = principalDe(ind, agg);
  const lineas: string[] = [];
  let titulo = "En el rango";
  let unidad: UnidadIndicador = ind.unidad;

  // Publicidad: presupuesto de cada mes del rango (el último registrado de cada mes)
  if (cap.presupuesto && cap.lineas) {
    const porMes = new Map<string, Movimiento>();
    for (const m of [...movs].filter((x) => x.tipo === "presupuesto").sort((a, b) => (a.fecha + a.creado_en).localeCompare(b.fecha + b.creado_en))) {
      porMes.set(m.fecha.slice(0, 7), m);
    }
    const presupuesto = [...porMes.values()].reduce((s, m) => s + (m.valores[cap.presupuesto!.key] ?? 0), 0);
    const gastado = agg?.[cap.lineas.key] ?? 0;
    if (presupuesto > 0) {
      principal = (gastado / presupuesto) * 100;
      unidad = "porcentaje";
      titulo = "Presupuesto gastado";
      lineas.push(`Gastado ${fmtNumero(gastado, "soles")} de ${fmtNumero(presupuesto, "soles")}`);
    } else {
      // Sin presupuesto registrado: se muestra lo gastado
      principal = regs.length ? gastado : null;
      unidad = "soles";
      titulo = "Gastado";
      lineas.push("Sin presupuesto registrado");
    }
  } else if (ind.calculo === "saldo" && agg) {
    titulo = "Resueltos en el rango";
    lineas.push(`${fmtNumero(agg.resueltos ?? 0)} resueltos de ${fmtNumero(agg.abiertos ?? 0)} nuevos`);
  } else if (cap.escala && agg) {
    const n = cap.escala.niveles.reduce((s, x) => s + (agg[x.key] ?? 0), 0);
    lineas.push(`${fmtNumero(n)} ${n === 1 ? "cliente calificó" : "clientes calificaron"}`);
    if (n) lineas.push([...cap.escala.niveles].reverse().filter((x) => agg[x.key]).map((x) => `${x.label}: ${fmtNumero(agg[x.key])}`).join(" · "));
  } else if (ind.calculo === "ratio" && agg) {
    const num = ind.campos.find((c) => c.rol === "num")!;
    const den = ind.campos.find((c) => c.rol === "den")!;
    if (cap.items?.modo === "plan") titulo = `Plan ${periodo.hasta.slice(0, 4)}`;
    if (cap.items?.modo === "precios") titulo = "Productos con precio";
    if (cap.items?.modo === "vencimientos") titulo = `Al día (${fechaCorta(periodo.hasta)})`;
    lineas.push(
      ind.unidad === "soles"
        ? `${fmtNumero(agg[num.key] ?? 0, "soles")} entre ${fmtNumero(agg[den.key] ?? 0)} ${den.label.toLowerCase()}`
        : `${fmtNumero(agg[num.key] ?? 0)} ${num.label.toLowerCase()} de ${fmtNumero(agg[den.key] ?? 0)} ${den.label.toLowerCase()}`,
    );
  }

  // Totales (CRM, seguidores): cuánto creció en el rango
  const stock = camposStock(ind);
  if (stock.length && ind.calculo !== "rating" && regs.length) {
    const orden = [...regs].sort((a, b) => (a.fecha + a.creado_en).localeCompare(b.fecha + b.creado_en));
    const valorEn = (m: Movimiento) => stock.reduce<number | null>((s, c) => (m.valores[c.key] == null ? s : (s ?? 0) + m.valores[c.key]!), null);
    // Se compara con el último registro anterior al rango (si existe)
    const conValor = [...(previo ? [previo] : []), ...orden].filter((m) => valorEn(m) !== null);
    if (conValor.length >= 2) {
      const dif = valorEn(conValor.at(-1)!)! - valorEn(conValor[0])!;
      lineas.push(`${dif >= 0 ? "+" : ""}${fmtNumero(dif)} desde el ${fechaCorta(conValor[0].fecha)}`);
    }
  }

  // Desglose por tipo (BPM y PHS)
  for (const t of cap.items?.tipos ?? []) {
    const n = agg?.[claveTipo(cap.items!.cuenta, t.key)] ?? 0;
    const si = cap.items!.estado ? (agg?.[claveTipo(cap.items!.estado.key, t.key)] ?? 0) : 0;
    lineas.push(`${t.label}: ${si} de ${n} conformes`);
  }

  // Datos complementarios (cumpleañeros, pedidos, errores...)
  for (const c of ind.campos.filter((x) => x.extra)) {
    const v = agg?.[c.key];
    if (v != null) lineas.push(`${c.label}: ${fmtNumero(v, c.unidad)}`);
  }
  if (cap.presupuesto) {
    // nada más
  } else if (ind.calculo === "rating" && agg?.posicion != null) {
    lineas.push(`Puesto ${fmtNumero(agg.posicion, "posicion")}`);
  }
  lineas.push(`${regs.length} ${regs.length === 1 ? "registro" : "registros"}`);

  return { principal, unidad, lineas, titulo };
}

const MES_GRAF = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Set", "Oct", "Nov", "Dic"];

/** Serie por fecha para el gráfico; si los registros abarcan más de 2 meses, una barra por mes. */
function seriePorDia(ind: Indicador, movs: Movimiento[], previo: Movimiento | null = null, porMes = false, color: string = COLOR_UNICO) {
  const cap = ind.captura!;
  // Totales (CRM, seguidores): la línea arranca en el último registro anterior al rango
  const regs = [...(previo ? [previo] : []), ...registrosDe(movs)];
  const grupo = (f: string) => (porMes ? f.slice(0, 7) : f);
  const fechas = [...new Set(regs.map((m) => grupo(m.fecha)))].sort();
  const delDiaTxt = porMes ? "del mes" : "del día";
  const stock = camposStock(ind);
  const redes = cap.lineas?.redes ?? [];
  const multi = !cap.lineas && stock.length > 1;
  const cuenta = cap.items?.cuenta;
  // Publicidad: barras apiladas por red (Facebook, Instagram, TikTok)
  const series: Serie[] = redes.length
    ? redes.map((r, i) => ({ key: r.key, nombre: r.label, color: colorDe(r.key, i) }))
    : multi
      ? stock.map((c, i) => ({ key: c.key, nombre: c.label, color: colorDe(c.key, i) }))
      : [{ key: "v", nombre: cap.items ? `${plural(cap.items.label)} ${delDiaTxt}` : cap.lineas ? `${plural(cap.lineas.label)} ${delDiaTxt}` : ind.nombre, color }];
  const datos = fechas.map((f) => {
    const delDia = regs.filter((m) => grupo(m.fecha) === f);
    const fila: Record<string, string | number | null> = { label: porMes ? `${MES_GRAF[Number(f.slice(5, 7)) - 1]} ${f.slice(2, 4)}` : fechaCorta(f) };
    if (redes.length) {
      for (const r of redes) fila[r.key] = delDia.reduce((s, m) => s + (m.valores[claveRed(cap.lineas!.key, r.key)] ?? 0), 0);
    } else if (multi) {
      const agg = agregar(ind, delDia);
      for (const c of stock) fila[c.key] = agg?.[c.key] ?? null;
    } else if (cuenta) {
      fila.v = delDia.reduce((s, m) => s + (m.valores[cuenta] ?? 0), 0);
    } else if (cap.lineas) {
      fila.v = delDia.reduce((s, m) => s + (m.valores[cap.lineas!.key] ?? 0), 0);
    } else {
      fila.v = principalDe(ind, agregar(ind, delDia));
    }
    return fila;
  });
  const acumula = Boolean(cap.items || cap.lineas || cap.conteo || (cap.campos ?? []).some((c) => c.agrega === "suma" && !ind.campos.find((x) => x.key === c.key)?.extra && ind.calculo === "valor"));
  const unidad: UnidadIndicador = cap.items ? "numero" : cap.lineas ? (cap.lineas.unidad === "soles" ? "soles" : "numero") : ind.unidad;
  return { datos, series, tipo: acumula ? ("barra" as const) : ("linea" as const), unidad };
}

function DetalleIndicador({
  ind,
  movs,
  hist,
  periodo,
  previo,
  mesSeleccionado,
  firmadas,
  color,
}: {
  ind: Indicador;
  movs: Movimiento[];
  hist: Movimiento[] | null;
  periodo: Periodo;
  previo: Movimiento | null;
  mesSeleccionado: boolean;
  firmadas: Map<string, string>;
  color: string;
}) {
  const cap = ind.captura!;
  const r = resumenRango(ind, movs, previo, hist, periodo);
  // Una barra por mes solo si los registros abarcan más de 2 meses; si no, por día (se ve el detalle)
  const fechasRegs = registrosDe(movs).map((m) => Date.parse(m.fecha));
  const porMes = fechasRegs.length > 1 && Math.max(...fechasRegs) - Math.min(...fechasRegs) > 62 * 864e5;
  const g = seriePorDia(ind, movs, mesSeleccionado ? null : previo, porMes, color);
  const regs = registrosDe(movs);
  const stock = camposStock(ind);
  const conGrafico = cap.grafico !== false;

  // Diferencia con el registro anterior (para totales como CRM o seguidores)
  const cronologico = [...(previo ? [previo] : []), ...[...regs].sort((a, b) => (a.fecha + a.creado_en).localeCompare(b.fecha + b.creado_en))];
  const anterior = new Map<string, Movimiento>();
  cronologico.forEach((m, i) => i > 0 && anterior.set(m.id, cronologico[i - 1]));
  const totalStock = (m: Movimiento | undefined) =>
    m ? stock.reduce<number | null>((s, c) => (m.valores[c.key] == null ? s : (s ?? 0) + m.valores[c.key]!), null) : null;

  return (
    <>
      <div className={cx("grid grid-cols-1", conGrafico && "lg:grid-cols-[300px_minmax(0,1fr)]")}>
        <div className="bg-deep p-5 text-white print:bg-white print:text-ink">
          <p className="text-[14px] font-medium text-white/80 print:text-ink-2">{r.titulo}</p>
          <p className={cx("mt-1.5 text-[32px] leading-none font-bold tracking-[-0.025em] tabular", r.principal === null && "text-[22px]")}>
            {r.principal === null ? "Sin datos" : fmtNumero(r.principal, r.unidad)}
          </p>
          <ul className="mt-4 space-y-1 border-t border-white/20 pt-3 text-[14px] text-white/90 print:text-ink-2">
            {r.lineas.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
        {conGrafico && (
          <div className="border-t border-line-2 p-4 lg:border-l lg:border-t-0">
            {g.datos.length && g.tipo === "linea" && g.series.length > 1 ? (
              <GraficosPorSerie datos={g.datos} series={g.series} unidad={g.unidad} />
            ) : g.datos.length ? (
              <GraficoDiario datos={g.datos} series={g.series} unidad={g.unidad} tipo={g.tipo} />
            ) : (
              <p className="grid h-[200px] place-items-center text-[14px] text-muted">Sin registros en este rango</p>
            )}
          </div>
        )}
      </div>

      {cap.items?.modo === "vencimientos" && (
        <div className="border-t border-line-2 p-5">
          <CronogramaVencimientos it={cap.items} movs={hist ?? []} hoy={periodo.hasta} />
          <Link href="/cronograma/inocuidad" className={cx(btnSm.secondary, "no-print mt-3")}>
            <CalendarRange className="h-4 w-4" /> Ver diagrama de Gantt
          </Link>
        </div>
      )}
      {cap.items?.modo === "precios" && <EvolucionPrecios ind={ind} movs={hist ?? []} periodo={periodo} />}
      {cap.items?.modo === "plan" && (
        <div className="border-t border-line-2">
          <PlanAnual it={cap.items} movs={hist ?? []} hoy={periodo.hasta} />
        </div>
      )}

      {regs.length > 0 && (
        // Abierto solo si no hay ningún gráfico ni vista (precios, vencimientos, plan) arriba
        <details className="group border-t border-line-2" open={!conGrafico && !cap.items?.modo}>
          <summary className="no-print cursor-pointer select-none px-5 py-3 text-[14px] font-semibold text-brand hover:bg-tint">
            {regs.length === 1 ? "Ver el registro" : `Ver los ${regs.length} registros`}
          </summary>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead>
                <tr className="border-b border-cabecera-linea bg-cabecera text-left text-[13px] text-ink">
                  <th className="px-5 py-2 font-semibold">Fecha</th>
                  {cap.texto && <th className="px-3 py-2 font-semibold">{cap.texto.label}</th>}
                  {cap.items && <th className="px-3 py-2 font-semibold">{plural(cap.items.label)}</th>}
                  {cap.lineas && <th className="px-3 py-2 font-semibold">{plural(cap.lineas.label)}</th>}
                  {cap.lineas && <th className="px-3 py-2 text-right font-semibold">Total</th>}
                  {(cap.campos ?? []).map((c) => (
                    <th key={c.key} className="px-3 py-2 text-right font-semibold">
                      {c.label.replace(/ \(.*\)$/, "")}
                    </th>
                  ))}
                  {stock.length > 0 && ind.calculo !== "rating" && <th className="px-3 py-2 text-right font-semibold">Cambio</th>}
                  {!cap.items?.evidencia && <th className="px-3 py-2 font-semibold">Evidencia</th>}
                </tr>
              </thead>
              <tbody>
                {regs.map((m) => {
                  const actual = totalStock(m);
                  const prev = totalStock(anterior.get(m.id));
                  const dif = actual !== null && prev !== null ? actual - prev : null;
                  return (
                    <tr key={m.id} className="border-b border-line-2 align-top last:border-0">
                      <td className="whitespace-nowrap px-5 py-2 font-medium text-ink">
                        {fechaLarga(m.fecha)}
                        {m.fecha_hasta && m.fecha_hasta !== m.fecha && <span className="block text-[12px] font-normal text-muted">al {fechaLarga(m.fecha_hasta)}</span>}
                        <RevisionEstado revision={m.revision} className="mt-0.5 flex!" />
                        {m.revision?.motivo && <span className="block max-w-[220px] text-[12px] font-normal whitespace-normal text-ink-2">{m.revision.motivo}</span>}
                      </td>
                      {cap.texto && <td className="px-3 py-2 text-ink">{m.detalle}</td>}
                      {cap.items && (
                        <td className="max-w-[560px] px-3 py-2 text-ink">
                          <ul className="space-y-1.5">
                            {itemsDe(ind, m).map((x, i) => (
                              <li key={i} className="whitespace-pre-line">
                                {x.tipo && <span className="mr-2 rounded-md bg-brand-50 px-1.5 py-0.5 text-[12px] font-bold text-brand">{cap.items!.tipos?.find((t) => t.key === x.tipo)?.label ?? x.tipo}</span>}
                                {x.titulo}
                                {x.ok !== undefined && (
                                  <span className={cx("ml-2 whitespace-nowrap text-[12px] font-semibold", x.ok ? "text-ok" : "text-bad")}>
                                    {cap.items!.estado!.label.replace(/[¿?]/g, "")}: {x.ok ? "Sí" : "No"}
                                  </span>
                                )}
                                {x.registrado && <span className="ml-2 whitespace-nowrap text-[12px] text-muted">Registrado {fmtFecha(x.registrado, true)}</span>}
                                {x.numero != null && (
                                  <span className="ml-2 whitespace-nowrap text-[12px] text-muted">
                                    {cap.items!.numero!.label}: {cap.items!.numero!.unidad === "soles" ? fmtNumero(x.numero, "soles") : x.numero}
                                  </span>
                                )}
                                {x.tabla && x.tabla.length > 0 && (
                                  <div className="my-1.5 max-w-[460px]">
                                    <TablaConteo titulo={cap.items!.titulo.label} filas={x.tabla.map((t) => ({ id: t.id, nombre: t.nombre, kardex: String(t.kardex), stock: String(t.stock) }))} />
                                  </div>
                                )}
                                {evidenciaDe(ind, m, x, i) && <EvidenciaEnlaces texto={evidenciaDe(ind, m, x, i)} firmadas={firmadas} compacto className="text-[13px]" />}
                                {(cap.items!.textos ?? []).map(
                                  (t) =>
                                    x.textos?.[t.key] && (
                                      <span key={t.key} className="mt-0.5 block text-[13px] text-ink-2">
                                        <span className="font-semibold">{t.label}:</span> {x.textos[t.key]}
                                      </span>
                                    ),
                                )}
                              </li>
                            ))}
                          </ul>
                        </td>
                      )}
                      {cap.lineas && (
                        <td className="px-3 py-2 tabular text-ink-2">
                          {(m.lineas ?? []).every((x) => typeof x === "number") ? (
                            (m.lineas ?? []).map((x) => fmtNumero(totalLinea(x), cap.lineas!.unidad)).join(" · ")
                          ) : (
                            <ul className="space-y-1">
                              {(m.lineas ?? []).map((x, i) =>
                                typeof x === "number" ? (
                                  <li key={i}>{fmtNumero(x, cap.lineas!.unidad)}</li>
                                ) : (
                                  <li key={i}>
                                    <span className="font-medium text-ink">{x.titulo}</span>
                                    <span className="text-muted">
                                      {" · "}
                                      {(cap.lineas!.redes ?? [])
                                        .filter((r) => x.montos[r.key] != null)
                                        .map((r) => `${r.label} ${fmtNumero(x.montos[r.key], "soles")}${x.dias?.[r.key] ? ` (${x.dias[r.key]} ${x.dias[r.key] === 1 ? "día" : "días"})` : ""}`)
                                        .join(" · ")}
                                    </span>
                                  </li>
                                ),
                              )}
                            </ul>
                          )}
                        </td>
                      )}
                      {cap.lineas && <td className="px-3 py-2 text-right font-semibold tabular text-ink">{fmtNumero(m.valores[cap.lineas.key], cap.lineas.unidad)}</td>}
                      {(cap.campos ?? []).map((c) => (
                        <td key={c.key} className="px-3 py-2 text-right tabular text-ink">
                          {fmtNumero(m.valores[c.key], c.unidad)}
                        </td>
                      ))}
                      {stock.length > 0 && ind.calculo !== "rating" && (
                        <td className={cx("px-3 py-2 text-right font-semibold tabular", dif === null ? "text-muted" : dif > 0 ? "text-ok" : dif < 0 ? "text-bad" : "text-ink-2")}>
                          {dif === null ? "—" : `${dif > 0 ? "+" : ""}${fmtNumero(dif)}`}
                        </td>
                      )}
                      {!cap.items?.evidencia && (
                        <td className="px-3 py-2">
                          <EvidenciaEnlaces texto={m.evidencia} firmadas={firmadas} compacto />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </>
  );
}

function ResumenGlobal({
  ind,
  empresas,
  movs,
  hist,
  periodo,
  previos,
  destino,
  comentarios,
  comenta,
}: {
  ind: Indicador;
  empresas: Empresa[];
  movs: Movimiento[];
  hist: Movimiento[] | null;
  periodo: Periodo;
  previos: Map<string, Movimiento>;
  destino: string;
  /** Comentarios de Gerencia en este indicador; null: aún sin activar */
  comentarios: Comentario[] | null;
  comenta: boolean;
}) {
  const conComentarios = comentarios !== null && (comenta || comentarios.length > 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-[14px]">
        <thead>
          <tr className="border-b border-cabecera-linea bg-cabecera text-left text-[13px] text-ink">
            <th className="px-5 py-2 font-semibold">Negocio</th>
            <th className="px-3 py-2 font-semibold">En el rango</th>
            <th className="px-3 py-2 font-semibold">Detalle</th>
            <th className="px-3 py-2 font-semibold">Último registro</th>
            {conComentarios && <th className="no-print px-3 py-2 font-semibold">Comentarios</th>}
          </tr>
        </thead>
        <tbody>
          {empresas.map((e) => {
            const delE = movs.filter((m) => m.empresa_id === e.id);
            const r = resumenRango(paraEmpresa(ind, e.id), delE, previos.get(`${e.id}|${ind.id}`) ?? null, hist?.filter((m) => m.empresa_id === e.id) ?? null, periodo);
            const ultimo = registrosDe(delE)[0];
            const nCom = comentarios?.filter((c) => c.empresa_id === e.id).length ?? 0;
            return (
              <tr key={e.id} className="border-b border-line-2 last:border-0">
                <td className="px-5 py-2.5">
                  <Link prefetch={false} href={`/ir?empresa=${e.slug}&to=${encodeURIComponent(destino)}`} className="hover:underline">
                    <EmpresaChip empresa={e} />
                  </Link>
                </td>
                <td className="px-3 py-2.5 text-[16px] font-bold tabular text-ink">{r.principal === null ? <span className="text-[14px] font-medium text-muted">Sin datos</span> : fmtNumero(r.principal, r.unidad)}</td>
                <td className="px-3 py-2.5 text-[13px] text-ink-2">{r.lineas.join(" · ")}</td>
                <td className="px-3 py-2.5 text-ink-2">{ultimo ? fechaLarga(ultimo.fecha) : "—"}</td>
                {conComentarios && (
                  <td className="no-print px-3 py-2.5">
                    {nCom > 0 || comenta ? (
                      <Link prefetch={false} href={`/ir?empresa=${e.slug}&to=${encodeURIComponent(`${destino}&indicador=${ind.id}`)}`} className="font-semibold text-brand hover:underline">
                        {nCom > 0 ? `Ver ${nCom}` : "Comentar"}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Totales de varias redes (Facebook, Instagram, TikTok): un gráfico por red, cada uno con su
 * propia escala. En un solo eje, una red grande (11 mil) aplasta a las pequeñas y su crecimiento no se ve.
 */
function GraficosPorSerie({
  datos,
  series,
  unidad,
  menorEsMejor,
}: {
  datos: Record<string, string | number | null>[];
  series: Serie[];
  unidad: UnidadIndicador;
  /** Precios: subir no es bueno */
  menorEsMejor?: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {series.map((s) => {
        // Cada serie en sus propias fechas: un producto sin registro ese día no deja huecos
        const propios = datos.filter((d) => typeof d[s.key] === "number");
        const vals = datos.map((d) => d[s.key]).filter((v): v is number => typeof v === "number");
        const primero = vals[0] ?? null;
        const ultimo = vals.at(-1) ?? null;
        const dif = primero !== null && ultimo !== null && vals.length > 1 ? ultimo - primero : null;
        const pct = dif !== null && primero ? (dif / primero) * 100 : null;
        return (
          <div key={s.key} className="min-w-0 rounded-xl border border-line-2 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} /> {s.nombre}
              </p>
              <p className="text-[16px] font-bold tabular text-ink">{ultimo === null ? "—" : fmtNumero(ultimo, unidad)}</p>
            </div>
            <p className={cx("text-[13px] font-semibold tabular", dif === null ? "text-muted" : dif === 0 ? "text-ink-2" : dif > 0 !== Boolean(menorEsMejor) ? "text-ok" : "text-bad")}>
              {dif === null ? "Sin comparación" : `${dif > 0 ? "+" : dif < 0 ? "−" : ""}${fmtNumero(Math.abs(dif), unidad)}${pct !== null ? ` (${pct > 0 ? "+" : ""}${pct.toFixed(1)} %)` : ""}`}
            </p>
            <GraficoDiario
              datos={propios}
              series={[s]}
              unidad={unidad}
              tipo="linea"
              alto={150}
              leyenda={false}
              grosorLinea={COLORES_REDES[s.key] ? 3.4 : undefined}
            />
          </div>
        );
      })}
    </div>
  );
}

/** Evolución de precios: un gráfico por producto, desde el último precio anterior al rango. */
function EvolucionPrecios({ ind, movs, periodo }: { ind: Indicador; movs: Movimiento[]; periodo: Periodo }) {
  const it = ind.captura!.items!;
  const productos = preciosEn(it, movs, periodo.desde, periodo.hasta);
  const con = productos.filter((p) => p.precio !== null);
  const sin = productos.filter((p) => p.precio === null);
  const base = new Set(con.map((p) => p.fechaPrevio).filter(Boolean));
  const datos = movs
    .filter((m) => m.tipo === "registro" && m.fecha <= periodo.hasta && (m.fecha >= periodo.desde || base.has(m.fecha)))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((m) => {
      const fila: Record<string, string | number | null> = { label: fechaCorta(m.fecha) };
      for (const p of con) {
        // Antes del rango solo cuenta el último precio de cada producto
        const vale = m.fecha >= periodo.desde || m.fecha === p.fechaPrevio;
        fila[p.id] = vale ? (m.valores[clavePrecio(p.id)] ?? null) : null;
      }
      return fila;
    });
  return (
    <div className="border-t border-line-2 p-5">
      {con.length > 0 && (
        <GraficosPorSerie datos={datos} series={con.map((p, i) => ({ key: p.id, nombre: `${p.nombre} (por ${nombreUnidad(unidadPrecio(p), 1)})`, color: colorSerie(i) }))} unidad="soles" menorEsMejor />
      )}
      {sin.length > 0 && <p className="mt-3 text-[13px] text-muted">Sin precio en el rango: {sin.map((p) => p.nombre).join(", ")}</p>}
    </div>
  );
}

/** «Responsable: Nombre» bajo el título del área (si el área ya lo definió). */
export function Responsable({ nombre }: { nombre: string | null }) {
  if (!nombre) return null;
  return (
    <span className="mt-1 flex items-center gap-1.5 text-[13px]">
      <UserCheck className="h-3.5 w-3.5 text-brand" /> Responsable: <span className="font-semibold text-ink">{nombre}</span>
    </span>
  );
}
